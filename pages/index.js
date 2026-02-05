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
  Grid
} from "@mui/material";
import { Business, RocketLaunch, CheckCircle } from "@mui/icons-material";

export default function Home() {
  const router = useRouter();

  const [tenantName, setTenantName] = useState("");
  const [tenant, setTenant] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  async function createTenant() {
    if (!tenantName) {
      setError("Enter company name");
      return;
    }

    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const res = await fetch("/api/tenant/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: tenantName })
      });

      const data = await res.json();
      setLoading(false);

      if (data.success) {
        setTenant(data.tenant);
        setSuccess("Company created successfully!");

        // Persist tenantId in session storage for the rest of the flow
        if (typeof window !== "undefined") {
          window.sessionStorage.setItem("tenantId", data.tenant.id);
        }

        // Redirect to workspace selection/creation step
        setTimeout(() => router.push("/workspaces"), 1500);
      } else {
        // Surface backend message (e.g. duplicate company) to the user
        setError(data.message || "Failed to create tenant");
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
        <Card sx={{ width: "100%", maxWidth: 500 }}>
          <CardContent sx={{ p: 4 }}>
            <Typography 
              variant="h2" 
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
            
            <Typography variant="h6" gutterBottom align="center" color="text.secondary">
              {!tenant ? "Create your company workspace" : "Welcome to your workspace!"}
            </Typography>

            {error && (
              <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError("")}>
                {error}
              </Alert>
            )}

            {success && (
              <Alert severity="success" sx={{ mb: 3 }} onClose={() => setSuccess("")}>
                {success}
              </Alert>
            )}

            {!tenant ? (
              <Box>
                <TextField
                  fullWidth
                  label="Company Name"
                  variant="outlined"
                  value={tenantName}
                  onChange={(e) => setTenantName(e.target.value)}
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
                  onClick={createTenant}
                  disabled={loading}
                  sx={{ mt: 3, mb: 2 }}
                  startIcon={<RocketLaunch />}
                >
                  {loading ? "Creating Company..." : "Create Company"}
                </Button>
              </Box>
            ) : (
              <Paper 
                sx={{ 
                  p: 4, 
                  textAlign: "center",
                  background: "linear-gradient(135deg, #667eea15 0%, #764ba215 100%)",
                  border: "2px solid",
                  borderColor: "primary.main",
                  borderRadius: 3
                }}
              >
                <CheckCircle 
                  sx={{ 
                    fontSize: 64, 
                    color: "success.main", 
                    mb: 2 
                  }} 
                />
                <Typography variant="h5" gutterBottom fontWeight="bold">
                  🎉 Welcome!
                </Typography>
                <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
                  You are now inside <strong>{tenant.name}</strong> workspace.
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Your company has been successfully created and you'll be redirected to set up your workspace.
                </Typography>
              </Paper>
            )}

            <Box sx={{ mt: 4, pt: 3, borderTop: "1px solid", borderColor: "divider" }}>
              <Typography variant="body2" align="center" color="text.secondary">
                Already have a company?{" "}
                <Button
                  variant="outlined"
                  size="small"
                  onClick={() => router.push("/signin")}
                  sx={{ ml: 2 }}
                >
                  Sign In
                </Button>
              </Typography>
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Container>
  );
}
