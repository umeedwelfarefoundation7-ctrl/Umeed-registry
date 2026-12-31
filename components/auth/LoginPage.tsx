"use client";
import React, { useState, useCallback, useEffect, useRef } from "react";
import Image from "next/image";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  Loader2,
  ShieldCheck,
  AlertCircle,
  Database,
  Wifi,
  WifiOff,
  LockKeyhole,
  RefreshCw,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Calculator,
} from "lucide-react";
import { useAuth } from "@/context/auth";
import { supabase, isSupabaseConfigured, getSiteUrl } from "@/lib/supabase";
import { useToast } from "@/components/ui";

const FAIL_COUNT_KEY = "umeed_login_fail_count";
const LOCK_UNTIL_KEY = "umeed_login_lock_until";
const CHALLENGE_AFTER_FAILS = 3;
const LOCKOUT_AFTER_FAILS = 5;
const LOCKOUT_SECONDS = 30;
const SUBMIT_THROTTLE_MS = 1500;
const RESET_COOLDOWN_SECONDS = 60;

interface MathChallenge {
  question: string;
  answer: number;
}

function generateMathChallenge(): MathChallenge {
  const isAddition = Math.random() >= 0.4;
  if (isAddition) {
    const a = Math.floor(Math.random() * 20) + 5;
    const b = Math.floor(Math.random() * 15) + 3;
    return { question: `${a} + ${b}`, answer: a + b };
  }
  const a = Math.floor(Math.random() * 20) + 12;
  const b = Math.floor(Math.random() * 10) + 2;
  return { question: `${a} - ${b}`, answer: a - b };
}

// ─── Input ────────────────────────────────────────────────────────────────────
function AuthInput({
  type,
  placeholder,
  value,
  onChange,
  icon,
  suffix,
  disabled,
}: {
  type: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  icon: React.ReactNode;
  suffix?: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <div className="relative">
      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 pointer-events-none">
        {icon}
      </span>
      <input
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className="w-full rounded-xl neu-inset bg-[#d8dee3] dark:bg-[#180a1a] pl-10 pr-10 py-3 text-sm text-[#3A0F34] dark:text-[#f6f1f7] placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#EAAA00] transition-all disabled:opacity-50"
      />
      {suffix && (
        <span className="absolute right-3.5 top-1/2 -translate-y-1/2">
          {suffix}
        </span>
      )}
    </div>
  );
}

// ─── LoginPage (Throttled + Math Verification after 3 fails + Forgot Password) ─
export default function LoginPage() {
  const { signIn } = useAuth();
  const { addToast } = useToast();

  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Failed-attempt protection & math challenge
  const [failCount, setFailCount] = useState(0);
  const [lockSeconds, setLockSeconds] = useState(0);
  const [challenge, setChallenge] = useState<MathChallenge>(() => generateMathChallenge());
  const [challengeInput, setChallengeInput] = useState("");

  // Forgot password state & resend throttle
  const [resetSent, setResetSent] = useState(false);
  const [resetCooldown, setResetCooldown] = useState(0);

  // Submit throttle guard
  const lastSubmitRef = useRef<number>(0);

  const needsChallenge = failCount >= CHALLENGE_AFTER_FAILS;

  // Hydrate persisted fail count / lockout window on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const savedFails = parseInt(sessionStorage.getItem(FAIL_COUNT_KEY) || "0", 10);
    if (!isNaN(savedFails) && savedFails > 0) setFailCount(savedFails);

    const savedLock = parseInt(sessionStorage.getItem(LOCK_UNTIL_KEY) || "0", 10);
    if (savedLock > Date.now()) {
      setLockSeconds(Math.ceil((savedLock - Date.now()) / 1000));
    }
  }, []);

  // Countdown timer for temporary lockout
  useEffect(() => {
    if (lockSeconds <= 0) return;
    const t = setTimeout(() => setLockSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [lockSeconds]);

  // Countdown timer for forgot-password email resend throttle
  useEffect(() => {
    if (resetCooldown <= 0) return;
    const t = setTimeout(() => setResetCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [resetCooldown]);

  const refreshChallenge = useCallback(() => {
    setChallenge(generateMathChallenge());
    setChallengeInput("");
  }, []);

  const persistFailures = useCallback((next: number) => {
    setFailCount(next);
    if (typeof window !== "undefined") {
      if (next > 0) sessionStorage.setItem(FAIL_COUNT_KEY, String(next));
      else sessionStorage.removeItem(FAIL_COUNT_KEY);
    }
  }, []);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setError("");

      // Throttle rapid repeated clicks
      const now = Date.now();
      if (now - lastSubmitRef.current < SUBMIT_THROTTLE_MS) {
        return;
      }
      lastSubmitRef.current = now;

      if (lockSeconds > 0) {
        setError(`Too many failed attempts. Please wait ${lockSeconds}s before trying again.`);
        return;
      }

      if (!email.trim() || !password.trim()) {
        setError("Both email and password are required.");
        return;
      }

      // After 3 failed attempts, require solving the random math verification
      if (needsChallenge) {
        const parsed = parseInt(challengeInput.trim(), 10);
        if (isNaN(parsed) || parsed !== challenge.answer) {
          setError("Incorrect verification answer. Please solve the math question to continue.");
          refreshChallenge();
          return;
        }
      }

      setLoading(true);
      const result = await signIn(email, password);
      setLoading(false);

      if (result.error) {
        const nextFails = failCount + 1;
        persistFailures(nextFails);

        if (nextFails >= CHALLENGE_AFTER_FAILS) {
          refreshChallenge();
        }

        if (nextFails >= LOCKOUT_AFTER_FAILS) {
          const lockUntil = Date.now() + LOCKOUT_SECONDS * 1000;
          if (typeof window !== "undefined") {
            sessionStorage.setItem(LOCK_UNTIL_KEY, String(lockUntil));
          }
          setLockSeconds(LOCKOUT_SECONDS);
          setError(
            `Too many failed attempts (${nextFails}). Login paused for ${LOCKOUT_SECONDS}s. You can also reset your password via email.`
          );
        } else {
          setError(
            nextFails >= CHALLENGE_AFTER_FAILS
              ? `${result.error} (Failed attempt ${nextFails}. Verification & Forgot Password unlocked.)`
              : `${result.error} (Attempt ${nextFails} of ${CHALLENGE_AFTER_FAILS})`
          );
        }
      } else {
        persistFailures(0);
        setLockSeconds(0);
        if (typeof window !== "undefined") {
          sessionStorage.removeItem(LOCK_UNTIL_KEY);
        }
        addToast(
          "success",
          "Access Granted",
          "Welcome to UMEED Clinical Registry."
        );
      }
    },
    [
      email,
      password,
      signIn,
      addToast,
      lockSeconds,
      needsChallenge,
      challengeInput,
      challenge.answer,
      refreshChallenge,
      failCount,
      persistFailures,
    ]
  );

  const handleForgotPassword = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setError("");
      setResetSent(false);

      if (resetCooldown > 0) return;

      const normalized = email.trim().toLowerCase();
      if (!normalized || !normalized.includes("@")) {
        setError("Please enter your authorized email address.");
        return;
      }

      if (!isSupabaseConfigured) {
        setError("Password reset email requires an active Supabase connection.");
        return;
      }

      setLoading(true);
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(normalized, {
        redirectTo: getSiteUrl(),
      });
      setLoading(false);

      if (resetErr) {
        setError(resetErr.message || "Could not send password reset email.");
      } else {
        setResetSent(true);
        setResetCooldown(RESET_COOLDOWN_SECONDS);
        addToast(
          "success",
          "Reset Email Sent",
          "Check your inbox for the password reset link."
        );
      }
    },
    [email, resetCooldown, addToast]
  );

  return (
    <div className="min-h-screen bg-[#DDE3E8] dark:bg-[#150917] flex items-center justify-center p-4 transition-colors duration-300">
      <div className="w-full max-w-md space-y-5 animate-in fade-in zoom-in-95 duration-300">
        {/* Brand Header */}
        <div className="text-center space-y-1">
          <div className="flex items-center justify-center mb-3">
            <div className="w-16 h-16 rounded-2xl neu-card bg-gradient-to-br from-[#EAAA00] to-[#b88500] flex items-center justify-center shadow-lg p-2 overflow-hidden">
              <Image
                src="/logo.png"
                alt="UMEED Logo"
                width={56}
                height={56}
                unoptimized
                className="w-full h-full object-contain"
                priority
              />
            </div>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#3A0F34] dark:text-[#f6f1f7]">
            UMEED Registry
          </h1>
          <p className="text-xs text-slate-500 dark:text-[#bdaec2]">
            Hemophilia Clinical Registry &amp; Intelligence — UWF
          </p>
        </div>

        {/* Database Connection Status Bar */}
        <div
          className={`flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium neu-inset ${
            isSupabaseConfigured
              ? "text-emerald-700 dark:text-emerald-300"
              : "text-amber-700 dark:text-amber-300"
          }`}
        >
          <div className="flex items-center gap-2">
            {isSupabaseConfigured ? (
              <>
                <Wifi size={13} className="flex-shrink-0" />
                <Database size={13} className="flex-shrink-0" />
                <span>Live DB Connected</span>
              </>
            ) : (
              <>
                <WifiOff size={13} className="flex-shrink-0" />
                <span>Local Clinical Registry Active</span>
              </>
            )}
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider opacity-80">
            Secure Portal
          </span>
        </div>

        {/* Auth Form Card */}
        <div className="neu-card p-6 border border-white/60 dark:border-[#54194c]/50">
          {mode === "login" ? (
            <>
              {/* Secure Access Banner */}
              <div className="flex items-center gap-2.5 p-3 rounded-xl neu-inset mb-5 text-[#3A0F34] dark:text-[#f6f1f7]">
                <LockKeyhole size={16} className="text-[#EAAA00] flex-shrink-0" />
                <div className="text-xs">
                  <span className="font-bold">Restricted Access</span>
                  <p className="text-[11px] text-slate-500 dark:text-[#bdaec2]">
                    Only authorized database users can sign in.
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-3">
                  {/* Email Address */}
                  <AuthInput
                    type="email"
                    placeholder="Authorized Email"
                    value={email}
                    onChange={setEmail}
                    icon={<Mail size={15} />}
                    disabled={loading || lockSeconds > 0}
                  />

                  {/* Password */}
                  <AuthInput
                    type={showPw ? "text" : "password"}
                    placeholder="Enter Secure Password"
                    value={password}
                    onChange={setPassword}
                    icon={<Lock size={15} />}
                    disabled={loading || lockSeconds > 0}
                    suffix={
                      <button
                        type="button"
                        onClick={() => setShowPw((v) => !v)}
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer transition-colors"
                        aria-label={showPw ? "Hide password" : "Show password"}
                      >
                        {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    }
                  />
                </div>

                {/* Random Math Verification Challenge (shown after 3 failed attempts) */}
                {needsChallenge && (
                  <div className="neu-inset rounded-xl p-3 space-y-2 border border-amber-500/30">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-300">
                        <Calculator size={14} />
                        <span>Security Check: What is {challenge.question} ?</span>
                      </div>
                      <button
                        type="button"
                        onClick={refreshChallenge}
                        className="text-slate-500 hover:text-[#EAAA00] transition-colors cursor-pointer"
                        title="Generate a new question"
                      >
                        <RefreshCw size={13} />
                      </button>
                    </div>
                    <input
                      type="number"
                      inputMode="numeric"
                      placeholder="Enter answer"
                      value={challengeInput}
                      onChange={(e) => setChallengeInput(e.target.value)}
                      disabled={loading || lockSeconds > 0}
                      className="w-full rounded-lg bg-[#dde3e8] dark:bg-[#221025] px-3 py-2 text-sm font-mono font-bold text-[#3A0F34] dark:text-[#f6f1f7] focus:outline-none focus:ring-2 focus:ring-[#EAAA00]"
                      required
                    />
                  </div>
                )}

                {/* Error Message */}
                {error && (
                  <div className="flex items-start gap-2 text-xs text-rose-600 dark:text-rose-400 neu-inset px-3 py-2.5 rounded-xl">
                    <AlertCircle size={14} className="flex-shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                {/* Submit Action */}
                <button
                  type="submit"
                  disabled={loading || lockSeconds > 0}
                  className="w-full flex items-center justify-center gap-2 rounded-xl neu-btn bg-[#EAAA00] text-[#190617] font-bold py-3 text-sm hover:bg-[#d49a00] active:scale-[0.98] transition-all duration-200 disabled:opacity-60 disabled:pointer-events-none cursor-pointer"
                >
                  {loading ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : lockSeconds > 0 ? (
                    <Clock size={16} />
                  ) : (
                    <LogIn size={16} />
                  )}
                  {loading
                    ? "Verifying Credentials…"
                    : lockSeconds > 0
                    ? `Locked — Retry in ${lockSeconds}s`
                    : "Sign In to Registry"}
                </button>

                {/* Forgot Password link (highlighted after 3 failed attempts) */}
                {needsChallenge && (
                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setError("");
                        setResetSent(false);
                        setMode("forgot");
                      }}
                      className="text-xs font-bold text-[#3A0F34] dark:text-[#EAAA00] hover:underline cursor-pointer"
                    >
                      Forgot Password? Send Reset Link to Email
                    </button>
                  </div>
                )}
              </form>
            </>
          ) : (
            /* Forgot Password Email Reset Flow */
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div className="flex items-center gap-2.5 p-3 rounded-xl neu-inset text-[#3A0F34] dark:text-[#f6f1f7]">
                <Mail size={16} className="text-[#EAAA00] flex-shrink-0" />
                <div className="text-xs">
                  <span className="font-bold">Reset Password via Email</span>
                  <p className="text-[11px] text-slate-500 dark:text-[#bdaec2]">
                    Enter your registered email to receive a password recovery link.
                  </p>
                </div>
              </div>

              <AuthInput
                type="email"
                placeholder="Authorized Email"
                value={email}
                onChange={setEmail}
                icon={<Mail size={15} />}
                disabled={loading || resetCooldown > 0}
              />

              {error && (
                <div className="flex items-start gap-2 text-xs text-rose-600 dark:text-rose-400 neu-inset px-3 py-2.5 rounded-xl">
                  <AlertCircle size={14} className="flex-shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {resetSent && (
                <div className="flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300 neu-inset px-3 py-2.5 rounded-xl">
                  <CheckCircle2 size={14} className="flex-shrink-0 mt-0.5" />
                  <span>
                    If this email is registered, a password reset link has been sent. Please check your inbox and spam folder.
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || resetCooldown > 0}
                className="w-full flex items-center justify-center gap-2 rounded-xl neu-btn bg-[#EAAA00] text-[#190617] font-bold py-3 text-sm hover:bg-[#d49a00] disabled:opacity-60 disabled:pointer-events-none cursor-pointer"
              >
                {loading ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />}
                {loading
                  ? "Sending Link…"
                  : resetCooldown > 0
                  ? `Resend Available in ${resetCooldown}s`
                  : "Send Reset Link"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setError("");
                  setMode("login");
                }}
                className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#3A0F34] dark:hover:text-[#f6f1f7] cursor-pointer pt-1"
              >
                <ArrowLeft size={13} />
                Back to Sign In
              </button>
            </form>
          )}

          {/* Clinical governance security footer */}
          <div className="pt-4 mt-4 border-t border-white/60 dark:border-[#38163f] text-center">
            <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <ShieldCheck size={13} className="text-emerald-500" />
              <span>
                Protected Health Information (PHI) — 256-bit encryption
              </span>
            </div>
            <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
              Need access? Contact your Umeed Foundation Administrator to
              provision an account.
            </p>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
          Umeed Welfare Foundation (Hemophilia) · UMEED v2.5 Pro
        </p>
      </div>
    </div>
  );
}
