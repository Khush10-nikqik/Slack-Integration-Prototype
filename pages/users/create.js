import { useEffect, useState } from "react";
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
  Tabs,
  Tab,
  Paper,
  Grid
} from "@mui/material";
import { PersonAdd, Login, Business, Description } from "@mui/icons-material";

export default function CreateUser() {
  const router = useRouter();

  const [tenantId, setTenantId] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [description, setDescription] = useState("");
  const [password, setPassword] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [workspaceId, setWorkspaceId] = useState("");
  const [tabValue, setTabValue] = useState(0);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const storedTenantId = window.sessionStorage.getItem("tenantId");
    const storedWorkspaceId = window.sessionStorage.getItem("workspaceId");

    if (storedTenantId) setTenantId(storedTenantId);
    if (storedWorkspaceId) setWorkspaceId(storedWorkspaceId);
  }, []);

  async function loginUser() {
    if (!tenantId || !loginEmail || !loginPassword) {
      setError("Tenant, Email, and Password are required for login");
      return;
    }

    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const res = await fetch("/api/users/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: loginEmail,
          password: loginPassword,
          tenantId
        })
      });

      const data = await res.json();
      setLoading(false);

      if (data.success) {
        setSuccess("Login successful!");
        
        // Store user session data
        if (typeof window !== "undefined") {
          window.sessionStorage.setItem("currentUserId", data.user.id);
          window.sessionStorage.setItem("userName", data.user.name);
          window.sessionStorage.setItem("tenantId", data.user.tenantId);
        }

        // Clear login form
        setLoginEmail("");
        setLoginPassword("");

        // Go to task creation step
        setTimeout(() => router.push("/tasks/create"), 1000);
      } else {
        setError(data.message || "Login failed");
      }
    } catch (err) {
      setLoading(false);
      setError("Network error. Please try again.");
    }
  }

  async function createUser() {
    if (!tenantId || !name || !email || !password) {
      setError("Tenant, Name, Email, and Password are required");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters long");
      return;
    }

    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const res = await fetch("/api/users/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          workspaceId,
          name,
          email,
          password,
          description
        })
      });

      const data = await res.json();
      setLoading(false);

      if (data.success) {
        setSuccess("User created successfully");

        // Persist current user as the assigner for tasks
        if (typeof window !== "undefined") {
          window.sessionStorage.setItem("currentUserId", data.user.id);
        }

        // Clear form
        setName("");
        setEmail("");
        setPassword("");
        setDescription("");

        // Go to task creation step
        setTimeout(() => router.push("/tasks/create"), 1000);
      } else {
        setError(data.message || "Failed to create user");
      }
    } catch (err) {
      setLoading(false);
      setError("Network error. Please try again.");
    }
  }

  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
    setError("");
    setSuccess("");
  };

  return (
    <Container maxWidth="md">
      <Box 
        sx={{ 
          minHeight: "100vh", 
          display: "flex", 
          alignItems: "center", 
          justifyContent: "center",
          py: 4
        }}
      >
        <Card sx={{ width: "100%", maxWidth: 600 }}>
          <CardContent sx={{ p: 4 }}>
            <Typography variant="h4" component="h1" gutterBottom align="center" fontWeight="bold">
              {tabValue === 0 ? "Create User" : "Login User"}
            </Typography>
            
            <Typography variant="h6" gutterBottom align="center" color="text.secondary">
              {tabValue === 0 ? "Create a new user account" : "Sign in to your account"}
            </Typography>

            <Tabs 
              value={tabValue} 
              onChange={handleTabChange} 
              sx={{ mb: 4 }}
              centered
            >
              <Tab icon={<PersonAdd />} label="Create User" />
              <Tab icon={<Login />} label="Login" />
            </Tabs>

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

            {tabValue === 0 ? (
              <Grid container spacing={3}>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="User Name"
                    variant="outlined"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={loading}
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Email Address"
                    type="email"
                    variant="outlined"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={loading}
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Password"
                    type="password"
                    variant="outlined"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    helperText="Minimum 6 characters"
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Description"
                    variant="outlined"
                    multiline
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    disabled={loading}
                    helperText="Optional"
                  />
                </Grid>
                <Grid item xs={12}>
                  <Button
                    fullWidth
                    variant="contained"
                    size="large"
                    onClick={createUser}
                    disabled={loading}
                    startIcon={<PersonAdd />}
                  >
                    {loading ? "Creating..." : "Create User"}
                  </Button>
                </Grid>
              </Grid>
            ) : (
              <Grid container spacing={3}>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Email Address"
                    type="email"
                    variant="outlined"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    disabled={loading}
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Password"
                    type="password"
                    variant="outlined"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    disabled={loading}
                  />
                </Grid>
                <Grid item xs={12}>
                  <Button
                    fullWidth
                    variant="contained"
                    size="large"
                    onClick={loginUser}
                    disabled={loading}
                    startIcon={<Login />}
                  >
                    {loading ? "Logging in..." : "Login"}
                  </Button>
                </Grid>
              </Grid>
            )}
          </CardContent>
        </Card>
      </Box>
    </Container>
  );
}
