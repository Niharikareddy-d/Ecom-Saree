import express from "express";

export default function register({ app, getDb, authMiddleware, adminOnly, getSettings, setSettings, saveSettings }) {
  const router = express.Router();

  // GET settings (public)
  router.get("/", async (req, res) => {
    try {
      const db = getDb();
      if (db) {
        const settings = await db.collection("settings").findOne({});
        return res.json(settings || {});
      }
      res.json(getSettings() || {});
    } catch (e) {
      res.status(500).json({ error: "Failed" });
    }
  });

  // POST/PUT settings (admin only)
  router.post("/", authMiddleware, adminOnly, async (req, res) => {
    try {
      const settings = req.body || {};
      console.log("Saving settings:", Object.keys(settings));
      
      // Remove _id field if present (MongoDB doesn't allow updating immutable _id field)
      const { _id, ...settingsWithoutId } = settings;
      
      const db = getDb();
      if (db) {
        const result = await db.collection("settings").updateOne(
          {},
          { $set: { ...settingsWithoutId, updatedAt: Date.now() } },
          { upsert: true }
        );
        console.log("MongoDB update result:", result);
        // Return the saved settings (without _id to avoid issues)
        return res.json(settingsWithoutId);
      }
      
      // File-based storage
      try {
        setSettings(settings);
        saveSettings();
        console.log("Settings saved to file successfully");
        res.json(settings);
      } catch (fileError) {
        console.error("File save error:", fileError);
        throw fileError;
      }
    } catch (e) {
      console.error("Settings save error:", e);
      const errorMessage = e?.message || e?.toString() || "Failed to save settings";
      console.error("Error details:", {
        message: errorMessage,
        stack: e?.stack,
        name: e?.name
      });
      res.status(500).json({ error: errorMessage });
    }
  });

  app.use("/api/settings", router);
}





