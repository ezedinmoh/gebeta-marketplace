import { useEffect, useState } from "react";
import { Delete } from "lucide-react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "./ui/input-otp";

const CODE_LENGTH = 6;
const RESEND_SECONDS = 30;
export const OTP_EXPIRY_SECONDS = 15 * 60;

export function formatCountdown(totalSeconds: number) {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function useResendCountdown() {
  const [seconds, setSeconds] = useState(RESEND_SECONDS);
  useEffect(() => {
    if (seconds <= 0) return;
    const timer = window.setTimeout(() => setSeconds((current) => Math.max(0, current - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);
  return { seconds, restart: () => setSeconds(RESEND_SECONDS) };
}

export function useOtpExpiryCountdown(initialSeconds = OTP_EXPIRY_SECONDS) {
  const [seconds, setSeconds] = useState(initialSeconds);
  useEffect(() => {
    if (seconds <= 0) return;
    const timer = window.setTimeout(() => setSeconds((current) => Math.max(0, current - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);
  return {
    seconds,
    expired: seconds <= 0,
    formatted: formatCountdown(seconds),
    restart: () => setSeconds(initialSeconds),
  };
}

export function NumberPad({
  onDigit,
  onBackspace,
  disabled = false,
}: {
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  disabled?: boolean | undefined;
}) {
  return (
    <div className="auth-number-pad" role="group" aria-label="Number pad">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
        <button
          key={digit}
          type="button"
          aria-label={`Digit ${digit}`}
          disabled={disabled}
          onClick={() => onDigit(digit)}
        >
          {digit}
        </button>
      ))}
      <span aria-hidden="true" />
      <button type="button" aria-label="Digit 0" disabled={disabled} onClick={() => onDigit("0")}>
        0
      </button>
      <button
        type="button"
        className="number-pad-backspace"
        aria-label="Delete last digit"
        disabled={disabled}
        onClick={onBackspace}
      >
        <Delete size={22} />
      </button>
    </div>
  );
}

export function CodeEntry({
  id,
  label,
  code,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  code: string;
  onChange: (value: string) => void;
  disabled?: boolean | undefined;
}) {
  return (
    <div className="auth-code-entry">
      <label className="otp-label" htmlFor={id}>
        {label}
      </label>
      <InputOTP
        id={id}
        aria-label={label}
        maxLength={CODE_LENGTH}
        value={code}
        onChange={(value) => onChange(value.replace(/\D/g, "").slice(0, CODE_LENGTH))}
        inputMode="numeric"
        autoComplete="one-time-code"
        containerClassName="otp-container"
        disabled={disabled}
      >
        <InputOTPGroup className="otp-group">
          {Array.from({ length: CODE_LENGTH }, (_, index) => (
            <InputOTPSlot key={index} index={index} className="otp-slot" />
          ))}
        </InputOTPGroup>
      </InputOTP>
      <NumberPad
        disabled={disabled}
        onDigit={(digit) => onChange(`${code}${digit}`.slice(0, CODE_LENGTH))}
        onBackspace={() => onChange(code.slice(0, -1))}
      />
    </div>
  );
}
