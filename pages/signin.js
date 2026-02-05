import { useState } from "react";
import { useRouter } from "next/router";
import {
  Container,
  Card,
  CardContent,
  TextField,
  Button,
  Typography,
  Box,
  Alert,
  Paper,
  Stepper,
  Step,
  StepLabel
} from "@mui/material";
import { Business, Person, ArrowBack } from "@mui/icons-material";

export default function SignInCompany() {
  const router = useRouter();

  const [companyName, setCompanyName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1); // 1: tenant signin, 2: user signin
  const [tenantId, setTenantId] = useState("");
  const [error, setError] = useState("");

  const steps = ['Company Sign In', 'User Sign In'];

  async function handleTenantSignIn() {
    if (!companyName.trim()) {
      setError("Enter company name");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/tenant/signin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: companyName })
      });

      const data = await res.json();
      setLoading(false);

      if (data.success) {
        setTenantId(data.tenant.id);
        if (typeof window !== "undefined") {
          window.sessionStorage.setItem("tenantId", data.tenant.id);
        }
        setStep(2);
      } else {
        setError(data.message || "Could not sign in to company");
      }
    } catch (err) {
      setLoading(false);
      setError("Network error. Please try again.");
    }
  }

  async function handleUserSignIn() {
    if (!userEmail.trim()) {
      setError("Enter your email");
      return;
    }

    if (!password.trim()) {
      setError("Enter your password");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/users/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          email: userEmail, 
          password: password,
          tenantId: tenantId 
        })
      });

      const data = await res.json();
      setLoading(false);

      if (data.success) {
        if (typeof window !== "undefined") {
          window.sessionStorage.setItem("userId", data.user.id);
          window.sessionStorage.setItem("userName", data.user.name);
          window.sessionStorage.setItem("workspaceId", data.user.workspaceId);
        }

        router.push("/workspaces");
      } else {
        setError(data.message || "Could not sign in user");
      }
    } catch (err) {
      setLoading(false);
      setError("Network error. Please try again.");
    }
  }

  return (
    <Container maxWidth="sm">
      <Box 
        sx={{ 
          minHeight: "100vh", 
          display: "flex", 
          alignItems: "center", 
          justifyContent: "center",
          py: 4,
          background: "linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)"
        }}
      >
        <Card sx={{ width: "100%", maxWidth: 400 }}>
          <CardContent sx={{ p: 4 }}>
            <Typography 
              variant="h4" 
              component="h1" 
              gutterBottom 
              align="center" 
              fontWeight="bold"
              sx={{
                background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text"
              }}
            >
              Skarya.AI
            </Typography>

            <Stepper activeStep={step - 1} sx={{ mb: 4 }}>
              {steps.map((label) => (
                <Step key={label}>
                  <StepLabel>{label}</StepLabel>
                </Step>
              ))}
            </Stepper>

            {error && (
              <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError("")}>
                {error}
              </Alert>
            )}

            {step === 1 ? (
              <Box>
                <Typography variant="h6" gutterBottom align="center">
                  <Business sx={{ mr: 1, verticalAlign: "middle" }} />
                  Sign in to your company
                </Typography>
                <TextField
                  fullWidth
                  label="Company Name"
                  variant="outlined"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  margin="normal"
                  disabled={loading}
                  InputProps={{
                    startAdornment: <Business sx={{ mr: 1, color: "text.secondary" }} />
                  }}
                />
                <Button
                  fullWidth
                  variant="contained"
                  size="large"
                  onClick={handleTenantSignIn}
                  disabled={loading}
                  sx={{ mt: 2, mb: 2 }}
                  startIcon={<Business />}
                >
                  {loading ? "Signing in..." : "Sign in to Company"}
                </Button>
              </Box>
            ) : (
              <Box>
                <Typography variant="h6" gutterBottom align="center">
                  <Person sx={{ mr: 1, verticalAlign: "middle" }} />
                  Sign in as user
                </Typography>
                
                <Paper sx={{ p: 2, mb: 3, bgcolor: "grey.50" }}>
                  <Typography variant="body2" color="text.secondary">
                    Company: <strong>{companyName}</strong>
                  </Typography>
                </Paper>

                <TextField
                  fullWidth
                  label="Email"
                  type="email"
                  variant="outlined"
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                  margin="normal"
                  disabled={loading}
                />
                <TextField
                  fullWidth
                  label="Password"
                  type="password"
                  variant="outlined"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  margin="normal"
                  disabled={loading}
                />
                <Button
                  fullWidth
                  variant="contained"
                  size="large"
                  onClick={handleUserSignIn}
                  disabled={loading}
                  sx={{ mt: 2, mb: 2 }}
                  startIcon={<Person />}
                >
                  {loading ? "Signing in..." : "Sign in"}
                </Button>
                <Button
                  fullWidth
                  variant="outlined"
                  onClick={() => {
                    setStep(1);
                    setError("");
                  }}
                  startIcon={<ArrowBack />}
                >
                  Back to Company Sign In
                </Button>
                
                <Box sx={{ mt: 2, textAlign: "center" }}>
                  <Typography variant="body2" color="text.secondary">
                    Don't have an account?{" "}
                    <Button
                      variant="text"
                      size="small"
                      onClick={() => router.push("/users/create")}
                    >
                      Create User
                    </Button>
                  </Typography>
                </Box>
              </Box>
            )}

            <Box sx={{ mt: 4, pt: 3, borderTop: "1px solid", borderColor: "divider" }}>
              <Typography variant="body2" align="center" color="text.secondary">
                Don't have a company yet?{" "}
                <Button
                  variant="outlined"
                  size="small"
                  onClick={() => router.push("/")}
                  sx={{ ml: 2 }}
                >
                  Create Company
                </Button>
              </Typography>
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Container>
  );
}


