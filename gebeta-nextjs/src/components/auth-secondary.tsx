"use client";
import { SafeImage } from "./safe-image";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "@/lib/navigation";
import { motion, MotionConfig, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Mail, Phone, ShieldCheck } from "lucide-react";

import { GebetaLogo } from "./gebeta-logo";

import {
  emailSchema,
  markOnboardingComplete,
  passwordSchema,
  phoneSchema,
  verificationCodeSchema,
} from "@/lib/customer-auth";
import {
  getRecoveryChallenge,
  requestRecovery,
  resetPassword,
  verifyRecovery,
} from "@/services/auth-service";

const emailArt = "/assets/email-verification.webp";
import {
  AuthLayout,
  StatusMessage,
  AuthField,
  PasswordField,
  SubmitButton,
  successArt,
  type Message,
} from "./auth-pages";
import { CodeEntry, useResendCountdown } from "./auth-code-entry";
export function ForgotPasswordPage() {
  const [method, setMethod] = useState<"email" | "phone">("email");
  const [step, setStep] = useState<"method" | "code">("method");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);
  const { seconds, restart } = useResendCountdown();
  const navigate = useNavigate();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const target = method === "email" ? email : phone;
    const parsed =
      method === "email" ? emailSchema.safeParse(target) : phoneSchema.safeParse(target);
    if (!parsed.success) {
      setMessage({
        text: parsed.error.issues[0]?.message ?? `Enter a valid ${method}.`,
        error: true,
      });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await requestRecovery(target);
      setStep("code");
      restart();
      setMessage({ text: "Account recovery is ready. Enter the six-digit code to continue." });
    } catch (error) {
      setMessage({
        text: error instanceof Error ? error.message : "Recovery could not be started.",
        error: true,
      });
    } finally {
      setBusy(false);
    }
  }

  async function verify(event: FormEvent) {
    event.preventDefault();
    const parsedCode = verificationCodeSchema.safeParse(code);
    if (!parsedCode.success) {
      setMessage({ text: "Enter the complete six-digit verification code.", error: true });
      return;
    }
    setBusy(true);
    try {
      await verifyRecovery(parsedCode.data);
      await navigate({ to: "/reset-password", replace: true });
    } catch (error) {
      setMessage({
        text: error instanceof Error ? error.message : "Recovery verification failed.",
        error: true,
      });
      setBusy(false);
    }
  }

  if (step === "code") {
    return (
      <AuthLayout
        title="Verify Recovery"
        subtitle={
          <>
            Enter the six-digit recovery code for
            <br />
            <strong>{method === "email" ? email : phone}</strong>
          </>
        }
        backTo="/login"
        backLabel="Back to login"
        className="verification-page"
      >
        <SafeImage
          className="auth-illustration email-illustration"
          src={emailArt}
          alt="An envelope representing account recovery"
          width={1152}
          height={864}
        />
        <form className="auth-form verification-form" onSubmit={verify} noValidate>
          <CodeEntry
            id="recovery-code"
            label="Six-digit recovery code"
            code={code}
            onChange={setCode}
            disabled={busy}
          />
          <StatusMessage message={message} />
          <SubmitButton busy={busy}>Verify & Continue</SubmitButton>
        </form>
        <p className="auth-switch verification-resend">
          Need the code again?{" "}
          <button
            type="button"
            disabled={seconds > 0 || busy}
            onClick={() => {
              restart();
              setMessage({ text: "Your recovery code is ready to use." });
            }}
          >
            Resend code{seconds > 0 ? ` (${seconds}s)` : ""}
          </button>
        </p>
        <p className="auth-switch">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setStep("method");
              setCode("");
              setMessage(null);
            }}
          >
            Change recovery details
          </button>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Forgot Password?"
      subtitle="Choose how you want to recover your account."
      backTo="/login"
      backLabel="Back to login"
      className="recovery-page"
    >
      <form className="auth-form" onSubmit={submit} noValidate>
        <div className="recovery-methods" role="radiogroup" aria-label="Recovery method">
          {(["email", "phone"] as const).map((option) => {
            const Icon = option === "email" ? Mail : Phone;
            return (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={method === option}
                className={method === option ? "selected" : ""}
                onClick={() => {
                  setMethod(option);
                  setMessage(null);
                }}
              >
                <span className="recovery-method-icon">
                  <Icon size={21} />
                </span>
                <span>
                  <strong>{option === "email" ? "Email" : "Phone Number"}</strong>
                  <small>Use your account {option}</small>
                </span>
                <span className="recovery-radio" aria-hidden="true" />
              </button>
            );
          })}
        </div>
        {method === "email" ? (
          <AuthField
            id="recovery-email"
            label="Email Address"
            icon={Mail}
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        ) : (
          <AuthField
            id="recovery-phone"
            label="Phone Number"
            icon={Phone}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+251 911 234 567"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
          />
        )}
        <StatusMessage message={message} />
        <SubmitButton busy={busy}>Continue</SubmitButton>
      </form>
      <p className="recovery-privacy-note">
        <ShieldCheck size={15} /> Your recovery details are used only to find your account.
      </p>
    </AuthLayout>
  );
}

export function ResetPasswordPage() {
  const [challenge] = useState(() => getRecoveryChallenge());
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState<Message>(
    challenge?.verified
      ? null
      : { text: "Verify your account with the recovery code first.", error: true },
  );
  const [complete, setComplete] = useState(false);
  const [busy, setBusy] = useState(false);
  const allowed = challenge?.verified === true;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!allowed) {
      setMessage({ text: "Verify the recovery code before choosing a password.", error: true });
      return;
    }
    const parsed = passwordSchema.safeParse(password);
    if (!parsed.success) {
      setMessage({
        text: parsed.error.issues[0]?.message ?? "Choose a stronger password.",
        error: true,
      });
      return;
    }
    if (password !== confirmation) {
      setMessage({ text: "The two passwords do not match.", error: true });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await resetPassword(parsed.data);
      setComplete(true);
      setMessage({ text: "Your password has been updated. You can now log in with it." });
    } catch (error) {
      setMessage({
        text: error instanceof Error ? error.message : "Your password could not be updated.",
        error: true,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title={complete ? "Password Updated" : "Set a New Password"}
      subtitle={
        complete ? "Your account is ready to use again." : "Choose a new password for your account."
      }
      backTo="/login"
      backLabel="Back to login"
      className="recovery-page"
    >
      {complete ? (
        <>
          <div className="success-icon-small" aria-hidden="true">
            <Check size={36} />
          </div>
          <StatusMessage message={message} />
          <Link className="entry-primary-button auth-link-button" to="/login">
            Continue to Log In <ArrowRight size={19} />
          </Link>
        </>
      ) : (
        <form className="auth-form" onSubmit={submit} noValidate>
          <PasswordField
            id="new-password"
            label="New Password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={!allowed}
          />
          <PasswordField
            id="confirm-password"
            label="Confirm New Password"
            autoComplete="new-password"
            placeholder="Repeat your new password"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            disabled={!allowed}
          />
          <StatusMessage message={message} />
          <SubmitButton busy={busy}>Update Password</SubmitButton>
          {!allowed && (
            <Link className="auth-secondary-link" to="/forgot-password">
              Start account recovery
            </Link>
          )}
        </form>
      )}
    </AuthLayout>
  );
}

export function AccountCreatedPage() {
  const reducedMotion = useReducedMotion();
  const navigate = useNavigate();
  async function explore() {
    markOnboardingComplete();
    await navigate({ to: "/", replace: true });
  }
  return (
    <MotionConfig reducedMotion="user">
      <main className="success-page">
        <span className="success-shape success-shape-one" aria-hidden="true" />
        <span className="success-shape success-shape-two" aria-hidden="true" />
        <section className="success-card">
          <GebetaLogo symbolOnly ride="arrive" className="success-riding-logo" />
          <motion.img
            className="success-illustration"
            src={successArt}
            alt="A green success check with leaves and confetti"
            width={1152}
            height={864}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: reducedMotion ? 0.1 : 0.4 }}
          />
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: reducedMotion ? 0 : 0.16 }}
          >
            <span className="success-eyebrow">WELCOME TO GEBETA</span>
            <h1>Success!</h1>
            <p>
              Your account has been created.
              <br />
              Good food is closer than ever.
            </p>
            <button className="entry-primary-button" onClick={() => void explore()}>
              Get Started <ArrowRight size={20} />
            </button>
          </motion.div>
        </section>
      </main>
    </MotionConfig>
  );
}

export function AuthCallbackPage() {
  return (
    <main className="callback-page">
      <GebetaLogo symbolOnly ride="once" />
      <h1>Sign-in unavailable</h1>
      <p role="status">
        This sign-in method isn’t available. Return to log in with your email and password.
      </p>
      <Link className="entry-primary-button auth-link-button" to="/login">
        Back to Log In <ArrowRight size={19} />
      </Link>
    </main>
  );
}

const legalContent = {
  terms: {
    title: "Terms of Use",
    intro:
      "These terms explain how to use Gebeta, manage your account, and place marketplace orders responsibly.",
    sections: [
      [
        "Your account",
        "Keep your sign-in details private and provide accurate account information. You are responsible for activity in your account and can update your profile or sign out at any time.",
      ],
      [
        "Marketplace orders",
        "Review products, prices, delivery details, payment choices, and order totals before confirming. Store availability, preparation times, and delivery estimates may change as your order progresses.",
      ],
      [
        "Your information",
        "Provide accurate account and delivery information, keep your sign-in details private, and review your order before confirming. You can update your profile or sign out at any time.",
      ],
    ],
  },
  privacy: {
    title: "Privacy Policy",
    intro:
      "This policy explains the information Gebeta uses to provide your shopping, ordering and delivery experience.",
    sections: [
      [
        "Information you provide",
        "We use the name, contact details, delivery information and shopping choices you provide to manage your account, orders and preferences.",
      ],
      [
        "External services",
        "If you add a product photo by URL, that image may be requested from its host. Map selection can request map tiles and address information from the map provider.",
      ],
      [
        "Your choices",
        "You can update your profile from Account, sign out when you finish, and review your orders, favourites and preferences whenever you return.",
      ],
    ],
  },
};

export function LegalPage({ kind }: { kind: keyof typeof legalContent }) {
  const content = legalContent[kind];
  return (
    <main className="legal-page">
      <div className="legal-topbar">
        <Link
          to="/create-account"
          className="entry-icon-button"
          aria-label="Back to create account"
        >
          <ArrowLeft size={22} />
        </Link>
        <GebetaLogo />
      </div>
      <article>
        <span className="eyebrow">GEBETA CUSTOMER CARE</span>
        <h1>{content.title}</h1>
        <p className="legal-intro">{content.intro}</p>
        {content.sections.map(([title, body]) => (
          <section key={title}>
            <h2>{title}</h2>
            <p>{body}</p>
          </section>
        ))}
        <p className="legal-updated">Last updated: 19 December 2026</p>
        <Link className="entry-primary-button auth-link-button" to="/create-account">
          Back to Create Account <ArrowRight size={19} />
        </Link>
      </article>
    </main>
  );
}
