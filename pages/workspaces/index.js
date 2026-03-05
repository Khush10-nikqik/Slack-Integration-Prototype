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
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  CircularProgress,
  Grid,
  Paper,
  Chip
} from "@mui/material";
import { Workspaces, Add, CheckCircle, PersonAdd } from "@mui/icons-material";
import SlackConnectButton from "../../components/SlackConnectButton";
import TeamsConnectButton from "../../components/TeamsConnectButton";
import TeamsChannelLinker from "../../components/TeamsChannelLinker";
import AddUsersToWorkspace from "../../components/AddUsersToWorkspace";

export default function WorkspaceSelector() {
  const router = useRouter();

  const [tenantId, setTenantId] = useState("");
  const [workspaces, setWorkspaces] = useState([]);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [addUsersOpen, setAddUsersOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const storedTenantId = window.sessionStorage.getItem("tenantId");
    const storedUserId = window.sessionStorage.getItem("userId");
    
    if (!storedTenantId || !storedUserId) {
      // No tenant or user in session; send user back to sign-in
      router.replace("/signin");
      return;
    }

    setTenantId(storedTenantId);
    loadWorkspaces(storedTenantId);

    // Check for OAuth success/error in URL
    const urlParams = new URLSearchParams(window.location.search);
    const oauthSuccess = urlParams.get('success');
    const oauthError = urlParams.get('error');
    
    if (oauthSuccess === 'slack_connected') {
      setSuccess("Slack connected successfully!");
      // Clean URL
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (oauthError) {
      const errorMessages = {
        'slack_access_denied': 'Slack access denied',
        'invalid_oauth': 'Invalid OAuth response',
        'oauth_failed': 'OAuth failed',
        'workspace_not_found': 'Workspace not found',
        'oauth_error': 'OAuth error occurred'
      };
      setError(errorMessages[oauthError] || 'Slack connection failed');
      // Clean URL
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  async function loadWorkspaces(tId) {
    setLoadingList(true);
    setError("");

    try {
      const res = await fetch("/api/workspaces/list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId: tId })
      });

      const data = await res.json();
      setLoadingList(false);

      if (data.success) {
        setWorkspaces(data.workspaces);
        if (data.workspaces.length > 0) {
          const firstId = data.workspaces[0].id;
          setSelectedWorkspaceId(firstId);
          if (typeof window !== "undefined") {
            window.sessionStorage.setItem("workspaceId", firstId);
          }
        }
      } else {
        setError(data.message || "Failed to load workspaces");
      }
    } catch (err) {
      setLoadingList(false);
      setError("Network error. Please try again.");
    }
  }

  async function handleCreateWorkspace() {
    if (!tenantId || !newName.trim()) {
      setError("Workspace name is required");
      return;
    }

    setError("");
    setSuccess("");
    setCreating(true);

    try {
      const res = await fetch("/api/workspaces/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          name: newName,
          description: newDescription
        })
      });

      const data = await res.json();
      setCreating(false);

      if (data.success) {
        const created = {
          id: data.workspace.id,
          name: data.workspace.name,
          description: data.workspace.description || ""
        };

        const updated = [...workspaces, created];
        setWorkspaces(updated);
        setSelectedWorkspaceId(created.id);

        if (typeof window !== "undefined") {
          window.sessionStorage.setItem("workspaceId", created.id);
        }

        setNewName("");
        setNewDescription("");
        setSuccess("Workspace created successfully!");
      } else {
        setError(data.message || "Failed to create workspace");
      }
    } catch (err) {
      setCreating(false);
      setError("Network error. Please try again.");
    }
  }

  function handleSelectWorkspace(id) {
    setSelectedWorkspaceId(id);
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem("workspaceId", id);
    }
  }

  function goNext() {
    if (!selectedWorkspaceId) {
      setError("Please select a workspace");
      return;
    }
    router.push("/dashboard");
  }

  const handleUsersAdded = () => {
    setSuccess("Users added to workspace successfully!");
  };

  return (
    <Container maxWidth="md">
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
        <Grid container spacing={4}>
          {/* Select Existing Workspace */}
          <Grid item xs={12} md={6}>
            <Card sx={{ height: "100%" }}>
              <CardContent sx={{ p: 4 }}>
                <Typography variant="h4" component="h2" gutterBottom fontWeight="bold">
                  <Workspaces sx={{ mr: 1, verticalAlign: "middle" }} />
                  Select Workspace
                </Typography>
                
                <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
                  Choose an existing workspace to continue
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

                {loadingList ? (
                  <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
                    <CircularProgress />
                  </Box>
                ) : (
                  <>
                    {workspaces.length > 0 ? (
                      <>
                        <FormControl fullWidth sx={{ mb: 3 }}>
                          <InputLabel>Select Workspace</InputLabel>
                          <Select
                            value={selectedWorkspaceId}
                            onChange={(e) => handleSelectWorkspace(e.target.value)}
                            label="Select Workspace"
                          >
                            {workspaces.map((w) => (
                              <MenuItem key={w.id} value={w.id}>
                                {w.name}
                              </MenuItem>
                            ))}
                          </Select>
                        </FormControl>
                        
                        {selectedWorkspaceId && (
                          <Paper sx={{ p: 2, mb: 3, bgcolor: "grey.50" }}>
                            <Typography variant="body2" color="text.secondary">
                              Selected: <strong>{workspaces.find(w => w.id === selectedWorkspaceId)?.name}</strong>
                            </Typography>
                            <Box sx={{ mt: 2 }}>
                              <SlackConnectButton 
                                workspaceId={selectedWorkspaceId}
                                isConnected={workspaces.find(w => w.id === selectedWorkspaceId)?.slack?.isConnected}
                                slackWorkspaceName={workspaces.find(w => w.id === selectedWorkspaceId)?.slack?.slackWorkspaceName}
                              />
                            </Box>
                            <Box sx={{ mt: 2 }}>
                              <TeamsConnectButton 
                                workspaceId={selectedWorkspaceId}
                              />
                            </Box>
                            <Box sx={{ mt: 2 }}>
                              <TeamsChannelLinker
                                tenantId={tenantId}
                                workspaceId={selectedWorkspaceId}
                              />
                            </Box>
                            <Box sx={{ mt: 2 }}>
                              <Button
                                variant="outlined"
                                size="small"
                                startIcon={<PersonAdd />}
                                onClick={() => setAddUsersOpen(true)}
                                fullWidth
                              >
                                Add Users from Tenant
                              </Button>
                            </Box>
                          </Paper>
                        )}

                        <Button
                          fullWidth
                          variant="contained"
                          size="large"
                          onClick={goNext}
                          disabled={!selectedWorkspaceId}
                          startIcon={<CheckCircle />}
                        >
                          Continue to Dashboard
                        </Button>
                      </>
                    ) : (
                      <Paper sx={{ p: 3, textAlign: "center", bgcolor: "grey.50" }}>
                        <Typography variant="body1" color="text.secondary">
                          No workspaces yet for this company.
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                          Create your first workspace to get started.
                        </Typography>
                      </Paper>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          </Grid>

          {/* Create New Workspace */}
          <Grid item xs={12} md={6}>
            <Card sx={{ height: "100%" }}>
              <CardContent sx={{ p: 4 }}>
                <Typography variant="h4" component="h2" gutterBottom fontWeight="bold">
                  <Add sx={{ mr: 1, verticalAlign: "middle" }} />
                  Create Workspace
                </Typography>
                
                <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
                  Create a new workspace for your team
                </Typography>

                <TextField
                  fullWidth
                  label="Workspace Name"
                  variant="outlined"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  margin="normal"
                  disabled={creating}
                  InputProps={{
                    startAdornment: <Workspaces sx={{ mr: 1, color: "text.secondary" }} />
                  }}
                />
                <TextField
                  fullWidth
                  label="Description"
                  variant="outlined"
                  multiline
                  rows={3}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  margin="normal"
                  disabled={creating}
                  helperText="Optional"
                />
                <Button
                  fullWidth
                  variant="contained"
                  size="large"
                  onClick={handleCreateWorkspace}
                  disabled={creating}
                  sx={{ mt: 3 }}
                  startIcon={<Add />}
                >
                  {creating ? "Creating..." : "Create Workspace"}
                </Button>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Box>

      <AddUsersToWorkspace
        open={addUsersOpen}
        onClose={() => setAddUsersOpen(false)}
        tenantId={tenantId}
        workspaceId={selectedWorkspaceId}
        onUsersAdded={handleUsersAdded}
      />
    </Container>
  );
}


