import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Lock,
  ArrowRight,
  AlertCircle,
  Eye,
  EyeOff,
  X,
  CheckCircle2,
  ArrowLeft,
  Mail,
} from "lucide-react";
import { useAdmin } from "./AdminContext";
import { ThemeToggle } from "../ThemeContext";

function Field({ label, type = "text", value, onChange, placeholder, error, autoFocus, trailingIcon }) {
  return (
    <div>
      <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text)", marginBottom: "6px" }}>
        {label}
      </label>
      <div style={{ position: "relative" }}>
        <input
          type={type}
          className="admin-input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoFocus={autoFocus}
          style={{
            paddingRight: trailingIcon ? "38px" : undefined,
            borderColor: error ? "rgba(239,68,68,0.5)" : undefined,
          }}
        />
        {trailingIcon && (
          <span
            style={{
              position: "absolute",
              right: "11px",
              top: "50%",
              transform: "translateY(-50%)",
              color: "var(--text-2)",
              cursor: "pointer",
              display: "flex",
            }}
          >
            {trailingIcon}
          </span>
        )}
      </div>
      {error && (
        <p style={{ marginTop: "5px", fontSize: "11px", color: "var(--danger-ink)", display: "flex", alignItems: "center", gap: "4px" }}>
          <X size={11} /> {error}
        </p>
      )}
    </div>
  );
}

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const { login, loading, error, api } = useAdmin();

  // Mode: "login" | "forgot" | "reset"
  const [mode, setMode] = useState("login");

  // Login states
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPwd, setShowLoginPwd] = useState(false);
  const [localError, setLocalError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  // Forgot / Reset states
  const [resetEmail, setResetEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetSuccessMessage, setResetSuccessMessage] = useState("");

  const clearErrors = () => {
    setLocalError("");
    setFieldErrors({});
    setResetSuccessMessage("");
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    clearErrors();
    const errs = {};
    if (!loginEmail.trim()) errs.loginEmail = "Email is required.";
    if (!loginPassword) errs.loginPassword = "Password is required.";
    if (Object.keys(errs).length) {
      setFieldErrors(errs);
      return;
    }
    const res = await login(loginEmail.trim(), loginPassword);
    if (res.success) navigate("/admin/dashboard");
    else setLocalError(res.message || "Login failed.");
  };

  const handleRequestReset = async (e) => {
    e.preventDefault();
    clearErrors();
    if (!resetEmail.trim()) {
      setFieldErrors({ resetEmail: "Admin email is required." });
      return;
    }

    setResetLoading(true);
    try {
      const res = await api.post("/auth/forgot-password", { email: resetEmail.trim() });
      setResetSuccessMessage(res.data.message || "Password reset instructions sent.");
      setMode("reset");
    } catch (err) {
      setLocalError(err.response?.data?.message || "Failed to request password reset.");
    } finally {
      setResetLoading(false);
    }
  };

  const handleConfirmReset = async (e) => {
    e.preventDefault();
    clearErrors();
    const errs = {};
    if (!resetToken.trim()) errs.resetToken = "Enter the reset code that was sent to you.";
    if (!newPassword || newPassword.length < 6) errs.newPassword = "Password must be at least 6 characters.";
    if (newPassword !== confirmPassword) errs.confirmPassword = "Passwords do not match.";

    if (Object.keys(errs).length) {
      setFieldErrors(errs);
      return;
    }

    setResetLoading(true);
    try {
      const res = await api.post("/auth/reset-password", {
        email: resetEmail.trim(),
        otp: resetToken.trim(),
        password: newPassword,
        confirmPassword,
      });
      setResetSuccessMessage(res.data.message || "Password has been reset successfully! You can now sign in.");
      setLoginEmail(resetEmail);
      setLoginPassword("");
      setMode("login");
    } catch (err) {
      setLocalError(err.response?.data?.message || "Failed to reset password.");
    } finally {
      setResetLoading(false);
    }
  };

  const displayError = localError || (mode === "login" ? error : "");

  return (
    <div className="admin-login-shell">
      <div className="admin-login-card" style={{ maxWidth: "440px", transition: "max-width 0.3s ease" }}>
        {/* Badge row */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "4px" }}>
          <span className="admin-badge-lock">
            <Lock size={12} /> Admin Portal
          </span>
          <div className="admin-login-tools">
            <span style={{ fontSize: "11px", color: "var(--text-2)", fontWeight: 600 }}>WorkshopOS HQ</span>
            <ThemeToggle />
          </div>
        </div>

        {/* Dynamic Titles */}
        {mode === "login" && (
          <>
            <h1 style={{ fontSize: "24px", fontWeight: 800, color: "var(--text)", margin: "0 0 6px 0", letterSpacing: "-0.5px" }}>
              Platform Administration
            </h1>
            <p style={{ color: "var(--text-2)", fontSize: "13px", lineHeight: "1.5", margin: "0 0 20px 0" }}>
              Sign in with your admin credentials to access the platform control panel.
            </p>
          </>
        )}

        {mode === "forgot" && (
          <>
            <h1 style={{ fontSize: "24px", fontWeight: 800, color: "var(--text)", margin: "0 0 6px 0", letterSpacing: "-0.5px" }}>
              Reset Admin Password
            </h1>
            <p style={{ color: "var(--text-2)", fontSize: "13px", lineHeight: "1.5", margin: "0 0 20px 0" }}>
              Enter your admin email to receive a secure password-reset link and OTP.
            </p>
          </>
        )}

        {mode === "reset" && (
          <>
            <h1 style={{ fontSize: "24px", fontWeight: 800, color: "var(--text)", margin: "0 0 6px 0", letterSpacing: "-0.5px" }}>
              Set New Password
            </h1>
            <p style={{ color: "var(--text-2)", fontSize: "13px", lineHeight: "1.5", margin: "0 0 20px 0" }}>
              Enter your reset token/OTP and choose a new secure password.
            </p>
          </>
        )}

        {/* Success Banner */}
        {resetSuccessMessage && (
          <div
            style={{
              padding: "12px 14px",
              background: "rgba(16,185,129,0.1)",
              border: "1px solid rgba(16,185,129,0.25)",
              color: "var(--success-ink)",
              borderRadius: "8px",
              fontSize: "12px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              marginBottom: "16px",
            }}
          >
            <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
            <span>{resetSuccessMessage}</span>
          </div>
        )}

        {/* Dev helper banner */}
        
        {/* Error Banner */}
        {displayError && (
          <div
            style={{
              padding: "12px 14px",
              background: "rgba(239,68,68,0.1)",
              border: "1px solid rgba(239,68,68,0.25)",
              color: "var(--danger-ink)",
              borderRadius: "8px",
              fontSize: "12px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              marginBottom: "16px",
            }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{displayError}</span>
          </div>
        )}

        {/* Form: LOGIN */}
        {mode === "login" && (
          <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <Field
              label="Admin Email"
              type="email"
              value={loginEmail}
              onChange={setLoginEmail}
              placeholder="admin@workshopos.com"
              autoFocus
              error={fieldErrors.loginEmail}
            />

            <div>
              <Field
                label="Password"
                type={showLoginPwd ? "text" : "password"}
                value={loginPassword}
                onChange={setLoginPassword}
                placeholder="••••••••••••"
                error={fieldErrors.loginPassword}
                trailingIcon={
                  <span onClick={() => setShowLoginPwd((v) => !v)}>
                    {showLoginPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                  </span>
                }
              />
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "6px", gap: "12px" }}>
                <button
                  type="button"
                  onClick={() => {
                    clearErrors();
                    setResetEmail(loginEmail);
                    setMode("forgot");
                  }}
                  style={{
                    background: "none",
                    border: "none",
                    padding: 0,
                    color: "var(--primary-ink)",
                    fontSize: "12px",
                    fontWeight: 600,
                    cursor: "pointer",
                    textDecoration: "underline",
                  }}
                >
                  Forgot Password?
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="admin-btn admin-btn-primary"
              style={{ padding: "12px", marginTop: "4px", fontSize: "13px" }}
              disabled={loading}
            >
              {loading ? (
                "Authenticating…"
              ) : (
                <>
                  <span>Sign in to Admin Panel</span> <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>
        )}

        {/* Form: FORGOT PASSWORD (STEP 1) */}
        {mode === "forgot" && (
          <form onSubmit={handleRequestReset} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <Field
              label="Admin Email"
              type="email"
              value={resetEmail}
              onChange={setResetEmail}
              placeholder="admin@workshopos.com"
              autoFocus
              error={fieldErrors.resetEmail}
            />

            <button
              type="submit"
              className="admin-btn admin-btn-primary"
              style={{ padding: "12px", fontSize: "13px" }}
              disabled={resetLoading}
            >
              {resetLoading ? "Sending Reset Code…" : <><span>Send Password Reset Link / OTP</span> <Mail size={15} /></>}
            </button>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "8px" }}>
              <button
                type="button"
                onClick={() => {
                  clearErrors();
                  setMode("login");
                }}
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  color: "var(--text-2)",
                  fontSize: "12px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                <ArrowLeft size={13} /> Back to Sign In
              </button>

              <button
                type="button"
                onClick={() => {
                  clearErrors();
                  setMode("reset");
                }}
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  color: "var(--primary-ink)",
                  fontSize: "12px",
                  cursor: "pointer",
                }}
              >
                Already have a reset code?
              </button>
            </div>
          </form>
        )}

        {/* Form: RESET PASSWORD (STEP 2) */}
        {mode === "reset" && (
          <form onSubmit={handleConfirmReset} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <Field
              label="Reset code"
              type="text"
              value={resetToken}
              onChange={setResetToken}
              placeholder="Enter the 6-digit code"
              autoFocus
              error={fieldErrors.resetToken}
            />

            <Field
              label="New Password"
              type={showNewPwd ? "text" : "password"}
              value={newPassword}
              onChange={setNewPassword}
              placeholder="Minimum 6 characters"
              error={fieldErrors.newPassword}
              trailingIcon={
                <span onClick={() => setShowNewPwd((v) => !v)}>
                  {showNewPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                </span>
              }
            />

            <Field
              label="Confirm New Password"
              type={showNewPwd ? "text" : "password"}
              value={confirmPassword}
              onChange={setConfirmPassword}
              placeholder="Re-enter new password"
              error={fieldErrors.confirmPassword}
            />

            <button
              type="submit"
              className="admin-btn admin-btn-primary"
              style={{ padding: "12px", fontSize: "13px", marginTop: "4px" }}
              disabled={resetLoading}
            >
              {resetLoading ? "Resetting Password…" : <><span>Set New Password</span> <ArrowRight size={15} /></>}
            </button>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "8px" }}>
              <button
                type="button"
                onClick={() => {
                  clearErrors();
                  setMode("login");
                }}
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  color: "var(--text-2)",
                  fontSize: "12px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                <ArrowLeft size={13} /> Back to Sign In
              </button>

              <button
                type="button"
                onClick={() => {
                  clearErrors();
                  setMode("forgot");
                }}
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  color: "var(--primary-ink)",
                  fontSize: "12px",
                  cursor: "pointer",
                }}
              >
                Request a new code
              </button>
            </div>
          </form>
        )}

        {/* Footer */}
        <div
          style={{
            marginTop: "24px",
            paddingTop: "18px",
            borderTop: "1px solid var(--border)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <a href="/" style={{ color: "var(--text-2)", fontSize: "12px", textDecoration: "none" }}>
            ← Back to Workshop App
          </a>
          <span style={{ fontSize: "11px", color: "var(--text-2)" }}>v2.5.0-admin</span>
        </div>
      </div>
    </div>
  );
}
