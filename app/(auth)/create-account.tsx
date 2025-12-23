import CreateAccountComponent from "@/components/auth/CreateAccountComponent";
import { useAuth } from "@/providers/AuthContext";
import { router } from "expo-router";
import { useState } from "react";

type AccountRole = 'athlete' | 'coach';

export default function CreateAccountPage() {
    const { signUp, loading } = useAuth();
    const [firstName, setFirstName] = useState("");
    const [lastName, setLastName] = useState("");
    const [email, setEmail] = useState("");
    const [confirmEmail, setConfirmEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [error, setError] = useState("");
    const [accountRole, setAccountRole] = useState<AccountRole>('athlete');

    const createAccount = async () => {
        try {
            setError('');
            if (!firstName || !lastName || !email || !password || !confirmPassword) {
                setError('Please fill in all fields');
                return;
            }

            if (password !== confirmPassword) {
                setError('Passwords do not match');
                return;
            }

            if (password.length < 8) {
                setError('Password must be at least 8 characters long');
                return;
            }

            await signUp({
                email,
                password,
                firstName,
                lastName,
                role: accountRole,
            });
            if (accountRole === 'athlete') {
                console.log('Nav')
                router.replace('/(auth)/athleteOnBoarding');
            } else {
                router.replace('/(auth)/coachOnBoarding');
            }
        } catch (err: any) {
            console.error('Sign up error:', err);
            setError(err.message || 'Failed to create account');
        }
    }
    //handle signin nav
    const navSignIn = () => {
        router.replace('/(auth)/sign-in');
    }
    const isFormValid = !!firstName && !!lastName && !!email && !!password && !!confirmPassword && (password === confirmPassword);
    //component
    return (
        <CreateAccountComponent
            firstName={firstName}
            setFirstName={setFirstName}
            lastName={lastName}
            setLastName={setLastName}
            email={email}
            setEmail={setEmail}
            password={password}
            setPassword={setPassword}
            confirmPassword={confirmPassword}
            setConfirmPassword={setConfirmPassword}
            error={error}
            loading={loading}
            isFormValid={isFormValid}
            handleSignIn={navSignIn}
            handleSignUp={createAccount}
            accountRole={accountRole}
            setAccountRole={setAccountRole}
        />
    );
}