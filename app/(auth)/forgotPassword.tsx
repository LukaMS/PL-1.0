import ForgotPasswordComponent from "@/components/auth/ForgotPasswordComponent";
import { router } from "expo-router";
import { useState } from "react";

export default function ForgotPasswordPage() {
    const [email, setEmail] = useState("");
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState("");

    const handleBack = () => {
        router.back();
    };

    const handleResetPassword = async () => {
        try {
            setError("");
            setSuccess(false);

            if (!email) {
                setError("Please enter your email.");
                return;
            }

            setLoading(true);
            //await authService.resetPassword(email);
            setSuccess(true);
        } catch (err: any) {
            console.error("Reset password error:", err);
            setError(err.message || "Failed to send password reset email");
        } finally {
            setLoading(false);
        }
    };

    return (
        <ForgotPasswordComponent
            email={email}
            setEmail={setEmail}
            loading={loading}
            success={success}
            error={error}
            handleBack={handleBack}
            handleResetPassword={handleResetPassword}
        />
    );
}