"use client";
import { usePreferences } from "./preferences-store";
import { SafeImage } from "./safe-image";
import { useEffect, useState, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { Link, getRouteApi, useNavigate } from "@/lib/navigation";
import { motion, MotionConfig } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useAccount } from "./account-store";
import { GebetaLogo } from "./gebeta-logo";
import {
  customerLoginSchema,
  customerRegistrationFormSchema,
  emailSchema,
  markOnboardingComplete,
  verificationCodeSchema,
} from "@/lib/customer-auth";
import { login, registerAccount, resendVerificationCode, verifyAccount } from "@/services/auth-service";
import { CodeEntry, useOtpExpiryCountdown, useResendCountdown } from "./auth-code-entry";
import { WorkspaceLoginOptions } from "./auth-workspace-logins";
import { GoogleSignInButton } from "./google-sign-in-button";

const emailArt = "/assets/email-verification.webp";
export const successArt = "/assets/account-success.webp";

export type Message = { text: string; error?: boolean } | null;

type AuthLayoutProps = {
  title: string;
  subtitle: ReactNode;
  children: ReactNode;
  backTo: "/welcome" | "/login" | "/create-account";
  backLabel: string;
  className?: string;
};

export function AuthLayout({
  title,
  subtitle,
  children,
  backTo,
  backLabel,
  className = "",
}: AuthLayoutProps) {
  return (
    <MotionConfig reducedMotion="user">
      <main className={`auth-page ${className}`}>
        <aside className="auth-visual" aria-label="Discover Gebeta">
          <div className="auth-visual-copy">
            <span className="eyebrow">GOOD FOOD. CLOSER TO YOU.</span>
            <h2>Addis eats here.</h2>
            <p>
              Discover neighbourhood favourites, order in a few taps, and let us bring something
              good your way.
            </p>
          </div>
          <SafeImage
            src="/assets/welcome-discover.webp"
            alt="A neighbourhood restaurant with a burger, salad and fresh juice"
            width={800}
            height={600}
            className="auth-visual-art"
          />
          <p className="auth-visual-foot">
            <ShieldCheck size={17} /> Local stores. Simple ordering. Reliable delivery.
          </p>
        </aside>
        <span className="auth-decoration auth-decoration-one" aria-hidden="true" />
        <span className="auth-decoration auth-decoration-two" aria-hidden="true" />
        <motion.section
          className="auth-card"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <div className="auth-topbar">
            <Link to={backTo} className="entry-icon-button" aria-label={backLabel}>
              <ArrowLeft size={22} />
            </Link>
            <span className="auth-secure-label">
              <ShieldCheck size={15} aria-hidden="true" /> Secure account access
            </span>
          </div>
          <Link to="/" className="auth-brand" aria-label="Gebeta home">
            <GebetaLogo tagline />
          </Link>
          <header className="auth-heading">
            <h1>{title}</h1>
            <div className="auth-subtitle">{subtitle}</div>
          </header>
          {children}
        </motion.section>
      </main>
    </MotionConfig>
  );
}

export function StatusMessage({ message }: { message: Message }) {
  if (!message) return null;
  return (
    <p
      className={`auth-status ${message.error ? "is-error" : ""}`}
      role={message.error ? "alert" : "status"}
    >
      {message.text}
    </p>
  );
}

type AuthFieldProps = ComponentProps<"input"> & {
  label: string;
  icon: LucideIcon;
  error?: string | undefined;
  trailing?: ReactNode | undefined;
};

export function AuthField({ label, icon: Icon, error, trailing, id, ...props }: AuthFieldProps) {
  const errorId = `${id}-error`;
  return (
    <div className={`auth-field ${error ? "has-error" : ""}`}>
      <label htmlFor={id}>{label}</label>
      <div className="auth-input-wrap">
        <Icon size={19} aria-hidden="true" />
        <input
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          {...props}
        />
        {trailing}
      </div>
      {error && (
        <span className="auth-field-error" id={errorId}>
          {error}
        </span>
      )}
    </div>
  );
}

export function PasswordField({
  label,
  error,
  ...props
}: Omit<AuthFieldProps, "icon" | "type" | "trailing">) {
  const [visible, setVisible] = useState(false);
  return (
    <AuthField
      {...props}
      label={label}
      error={error}
      icon={LockKeyhole}
      type={visible ? "text" : "password"}
      trailing={
        <button
          className="password-toggle"
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      }
    />
  );
}

export function SubmitButton({ busy, disabled = false, children }: { busy: boolean; disabled?: boolean; children: ReactNode }) {
  return (
    <button className="entry-primary-button auth-submit" type="submit" disabled={busy || disabled}>
      {busy ? <span className="button-spinner" aria-hidden="true" /> : null}
      <span>{busy ? "Please wait…" : children}</span>
      {!busy && <ArrowRight size={19} />}
    </button>
  );
}

export function SkipForNow() {
  const navigate = useNavigate();
  const { update } = usePreferences();
  return (
    <div className="auth-guest-entry">
      <button
        type="button"
        onClick={() => {
          update({ onboardingComplete: true });
          void navigate({ to: "/" });
        }}
      >
        Skip for now
      </button>
      <p>Browse freely and save your favourites as you go.</p>
    </div>
  );
}

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);
  const { refresh } = useAccount();
  const navigate = useNavigate();

  async function finishLogin(loginEmail: string, loginPassword: string) {
    setBusy(true);
    setErrors({});
    setMessage(null);
    try {
      const signedIn = await login(loginEmail, loginPassword, remember);
      await refresh();
      markOnboardingComplete();
      const returnTo = window.sessionStorage.getItem("gebeta.login.return");
      window.sessionStorage.removeItem("gebeta.login.return");
      await navigate({
        to: signedIn.roles.some((role) => role !== "customer")
          ? "/dashboard"
          : returnTo?.startsWith("/profile")
            ? returnTo
            : "/",
        replace: true,
      });
    } catch (error) {
      setMessage({
        text: error instanceof Error ? error.message : "Login failed. Please try again.",
        error: true,
      });
      setBusy(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = customerLoginSchema.safeParse({ email, password });
    if (!result.success) {
      const fields = result.error.flatten().fieldErrors;
      setErrors({ email: fields["email"]?.[0] ?? "", password: fields["password"]?.[0] ?? "" });
      return;
    }
    await finishLogin(result.data.email, password);
  }

  return (
    <AuthLayout
      title="Welcome Back"
      subtitle="Sign in to pick up your orders, favourites and saved details."
      backTo="/welcome"
      backLabel="Back to welcome"
    >
      <form className="auth-form" onSubmit={submit} noValidate>
        <AuthField
          id="login-email"
          label="Email Address"
          icon={Mail}
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          error={errors["email"]}
          onChange={(event) => setEmail(event.target.value)}
        />
        <PasswordField
          id="login-password"
          label="Password"
          placeholder="Your password"
          autoComplete="current-password"
          value={password}
          error={errors["password"]}
          onChange={(event) => setPassword(event.target.value)}
        />
        <div className="auth-form-meta">
          <label className="remember-me">
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
            />{" "}
            Remember me
          </label>
          <Link to="/forgot-password">Forgot Password?</Link>
          {message?.text.includes("verify your email") && (
            <Link to="/verify-email" search={{ email }}>
              Verify email
            </Link>
          )}
        </div>
        <StatusMessage message={message} />
        <SubmitButton busy={busy}>Log In</SubmitButton>
      </form>
      <GoogleSignInButton
        text="continue_with"
        disabled={busy}
        onSuccess={async (signedIn) => {
          setBusy(true);
          setMessage(null);
          await refresh();
          markOnboardingComplete();
          const returnTo = window.sessionStorage.getItem("gebeta.login.return");
          window.sessionStorage.removeItem("gebeta.login.return");
          await navigate({
            to: signedIn.roles.some((role) => role !== "customer")
              ? "/dashboard"
              : returnTo?.startsWith("/profile")
                ? returnTo
                : "/",
            replace: true,
          });
        }}
        onError={(text) => setMessage({ text, error: true })}
      />
      <p className="auth-switch">
        Don’t have an account? <Link to="/create-account">Create Account</Link>
      </p>
      <p className="auth-privacy-note">
        <ShieldCheck size={15} /> Your details are kept private.
      </p>
      <WorkspaceLoginOptions busy={busy} onLogin={finishLogin} />
      <SkipForNow />
    </AuthLayout>
  );
}

export function CreateAccountPage() {
  const [values, setValues] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    acceptedTerms: false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);
  const { refresh } = useAccount();
  const navigate = useNavigate();

  function update<Key extends keyof typeof values>(key: Key, value: (typeof values)[Key]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = customerRegistrationFormSchema.safeParse(values);
    if (!result.success) {
      const fields = result.error.flatten().fieldErrors;
      setErrors(
        Object.fromEntries(
          Object.entries(fields).map(([key, messages]) => [key, messages?.[0] ?? ""]),
        ),
      );
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await registerAccount(result.data);
      await navigate({ to: "/verify-email", search: { email: result.data.email } });
    } catch (error) {
      setMessage({
        text: error instanceof Error ? error.message : "Your account could not be created.",
        error: true,
      });
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Create Account"
      subtitle="Save your favourites, follow every delivery and pick up where you left off."
      backTo="/login"
      backLabel="Back to login"
      className="create-account-page"
    >
      <form className="auth-form" onSubmit={submit} noValidate>
        <AuthField
          id="register-name"
          label="Full Name"
          icon={UserRound}
          autoComplete="name"
          placeholder="Your full name"
          value={values.fullName}
          error={errors["fullName"]}
          onChange={(event) => update("fullName", event.target.value)}
        />
        <AuthField
          id="register-email"
          label="Email Address"
          icon={Mail}
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={values.email}
          error={errors["email"]}
          onChange={(event) => update("email", event.target.value)}
        />
        <AuthField
          id="register-phone"
          label="Phone Number"
          icon={Phone}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="+251 911 234 567"
          value={values.phone}
          error={errors["phone"]}
          onChange={(event) => update("phone", event.target.value)}
        />
        <PasswordField
          id="register-password"
          label="Password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          value={values.password}
          error={errors["password"]}
          onChange={(event) => update("password", event.target.value)}
        />
        <PasswordField
          id="register-confirm-password"
          label="Confirm Password"
          autoComplete="new-password"
          placeholder="Repeat your password"
          value={values.confirmPassword}
          error={errors["confirmPassword"]}
          onChange={(event) => update("confirmPassword", event.target.value)}
        />
        <div className="password-requirements" aria-live="polite">
          <span className={values.password.length >= 8 ? "met" : ""}>
            <Check size={13} /> At least 8 characters
          </span>
          <span
            className={
              values.confirmPassword && values.password === values.confirmPassword ? "met" : ""
            }
          >
            <Check size={13} /> Passwords match
          </span>
        </div>
        <div className="terms-field">
          <label>
            <input
              type="checkbox"
              checked={values.acceptedTerms}
              onChange={(event) => update("acceptedTerms", event.target.checked)}
            />
            <span>
              I agree to Gebeta’s <Link to="/terms">Terms</Link> and{" "}
              <Link to="/privacy">Privacy Policy</Link>.
            </span>
          </label>
          {errors["acceptedTerms"] && (
            <span className="auth-field-error">{errors["acceptedTerms"]}</span>
          )}
        </div>
        <StatusMessage message={message} />
        <SubmitButton busy={busy}>Create Account</SubmitButton>
      </form>
      <GoogleSignInButton
        text="signup_with"
        disabled={busy}
        onSuccess={async (signedIn) => {
          setBusy(true);
          setMessage(null);
          await refresh();
          markOnboardingComplete();
          await navigate({
            to: signedIn.roles.some((role) => role !== "customer") ? "/dashboard" : "/",
            replace: true,
          });
        }}
        onError={(text) => setMessage({ text, error: true })}
      />
      <p className="auth-switch">
        Already have an account? <Link to="/login">Log In</Link>
      </p>
      <p className="auth-privacy-note">
        <ShieldCheck size={15} /> Your details are kept private.
      </p>
      <SkipForNow />
    </AuthLayout>
  );
}

const verifyEmailRoute = getRouteApi("/verify-email");

export function VerifyEmailPage() {
  const { email = "" } = verifyEmailRoute.useSearch();
  const [emailAddress, setEmailAddress] = useState(email);
  const [code, setCode] = useState("");
  const { seconds, restart } = useResendCountdown();
  const otpExpiry = useOtpExpiryCountdown();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const { refresh } = useAccount();
  const navigate = useNavigate();

  useEffect(() => setEmailAddress(email), [email]);

  async function verify(event: FormEvent) {
    event.preventDefault();
    if (otpExpiry.expired) {
      setMessage({ text: "This verification code has expired. Request a new code.", error: true });
      return;
    }
    const parsedEmail = emailSchema.safeParse(emailAddress);
    if (!parsedEmail.success) {
      setMessage({ text: "Enter the email address you used to create your account.", error: true });
      return;
    }
    const parsedCode = verificationCodeSchema.safeParse(code);
    if (!parsedCode.success) {
      setMessage({ text: "Enter the complete six-digit verification code.", error: true });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await verifyAccount(parsedEmail.data, parsedCode.data);
      await refresh();
      markOnboardingComplete();
      await navigate({ to: "/account-created", replace: true });
    } catch (error) {
      setMessage({
        text: error instanceof Error ? error.message : "Verification failed.",
        error: true,
      });
      setBusy(false);
    }
  }

  async function resend() {
    if (seconds > 0 || busy) return;
    const validEmail = emailSchema.safeParse(emailAddress.trim());
    if (!validEmail.success) {
      setMessage({ text: "Enter your account email before requesting a new code.", error: true });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await resendVerificationCode(validEmail.data);
      restart();
      otpExpiry.restart();
      setCode("");
      setMessage({ text: "If an unverified account exists, a new verification code has been sent." });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Could not resend verification code.", error: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Verify Your Email"
      subtitle={
        <>
          Enter the six-digit verification code for
          <br />
          <strong>{emailAddress || "your email address"}</strong>
        </>
      }
      backTo="/create-account"
      backLabel="Back to create account"
      className="verification-page"
    >
      <SafeImage
        className="auth-illustration email-illustration"
        src={emailArt}
        alt="An envelope with a green verification check"
        width={1152}
        height={864}
      />
      <form className="auth-form verification-form" onSubmit={verify} noValidate>
        {!email && (
          <AuthField
            id="verification-email"
            label="Account Email"
            icon={Mail}
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={emailAddress}
            onChange={(event) => setEmailAddress(event.target.value)}
          />
        )}
        <CodeEntry
          id="verification-code"
          label="Six-digit verification code"
          code={code}
          onChange={setCode}
          disabled={busy || otpExpiry.expired}
        />
        <p
          className="auth-switch"
          role="status"
          aria-live="polite"
          style={otpExpiry.expired ? { color: "#b91c1c", fontWeight: 600 } : undefined}
        >
          {otpExpiry.expired
            ? "Code expired. Please request a new code."
            : `Code expires in ${otpExpiry.formatted}`}
        </p>
        <StatusMessage message={message} />
        <SubmitButton busy={busy} disabled={otpExpiry.expired}>Continue</SubmitButton>
      </form>
      <p className="auth-switch verification-resend">
        Need the code again?{" "}
        <button type="button" disabled={seconds > 0 || busy} onClick={resend}>
          Resend code{seconds > 0 ? ` (${seconds}s)` : ""}
        </button>
      </p>
    </AuthLayout>
  );
}

export {
  ForgotPasswordPage,
  ResetPasswordPage,
  AccountCreatedPage,
  AuthCallbackPage,
  LegalPage,
} from "./auth-secondary";
