import { useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { register, clearAuth } from "@/lib/auth";
import { normalizeEmail, isValidEmailFormat, isValidPassword, validateName, filterNameInput, filterEmailInput } from "@/lib/validation";
import { Eye, EyeOff } from "lucide-react";

const Register = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; email?: string; password?: string }>({});

  const handleSubmit = async () => {
    setError(null);
    setFieldErrors({});
    const normalizedEmail = normalizeEmail(email);
    const nameResult = validateName(name);

    if (name && !nameResult.valid) {
      setFieldErrors((e) => ({ ...e, name: nameResult.error ?? "Invalid name" }));
      return;
    }
    if (!normalizedEmail) {
      setFieldErrors((e) => ({ ...e, email: "Please enter a valid email address" }));
      return;
    }
    if (!isValidEmailFormat(normalizedEmail)) {
      setFieldErrors((e) => ({ ...e, email: "Please enter a valid email (letters, numbers, @ and . only)" }));
      return;
    }
    if (!isValidPassword(password)) {
      setFieldErrors((e) => ({ ...e, password: "Password must be at least 8 characters" }));
      return;
    }

    try {
      await register({ name: nameResult.value ?? undefined, email: normalizedEmail, password });
      clearAuth();
      const params = new URLSearchParams(location.search);
      const redirect = params.get("redirect");
      navigate(redirect ? `/login?redirect=${encodeURIComponent(redirect)}&registered=1` : "/login?registered=1");
    } catch (e) {
      if (e instanceof TypeError) {
        setError("Backend is not connected");
        return;
      }
      const msg = e instanceof Error ? e.message : "REGISTRATION_FAILED";
      if (msg === "EMAIL_EXISTS") setError("User already exists");
      else setError(msg);
    }
  };

  return (
    <div className="container px-4 py-8">
      <div className="max-w-md mx-auto bg-card rounded-lg p-6 space-y-4">
        <h1 className="font-serif text-3xl font-bold">Register</h1>
        {error && <p className="text-destructive">{error}</p>}
        <div>
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            value={name}
            onChange={(e) => setName(filterNameInput(e.target.value))}
            placeholder="Full Name"
            maxLength={30}
            className={fieldErrors.name ? "border-red-500" : ""}
          />
          {fieldErrors.name && <p className="text-sm text-destructive mt-1">{fieldErrors.name}</p>}
        </div>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(filterEmailInput(e.target.value))}
            placeholder="User@email.com"
            className={fieldErrors.email ? "border-red-500" : ""}
          />
          {fieldErrors.email && <p className="text-sm text-destructive mt-1">{fieldErrors.email}</p>}
        </div>
        <div>
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`pr-10 ${fieldErrors.password ? "border-red-500" : ""}`}
              placeholder="Password"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {fieldErrors.password && <p className="text-sm text-destructive mt-1">{fieldErrors.password}</p>}
        </div>
        <Button className="w-full" onClick={handleSubmit}>
          Create Account
        </Button>
        <div className="text-center">
          <Link
            to={(() => {
              const params = new URLSearchParams(location.search);
              const redirect = params.get("redirect");
              return redirect ? `/login?redirect=${encodeURIComponent(redirect)}` : "/login";
            })()}
            className="text-sm text-primary hover:underline"
          >
            I already have an account
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Register;
