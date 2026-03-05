import { useEffect, useState } from "react";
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
  Paper,
  Grid
} from "@mui/material";
import { TaskAlt, Person, Send, Flag } from "@mui/icons-material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";

// Extend dayjs with UTC plugin
dayjs.extend(utc);

export default function CreateTask() {
  const [tenantId, setTenantId] = useState("");
  const [workspaceId, setWorkspaceId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("Backlog");
  const [priority, setPriority] = useState("Medium");
  const [dueDate, setDueDate] = useState(null);
  const [fromDate, setFromDate] = useState(null);
  const [assignedBy, setAssignedBy] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;

    const storedTenantId = window.sessionStorage.getItem("tenantId");
    const storedWorkspaceId = window.sessionStorage.getItem("workspaceId");
    const storedCurrentUserId = window.sessionStorage.getItem("userId");

    if (storedTenantId) setTenantId(storedTenantId);
    if (storedWorkspaceId) setWorkspaceId(storedWorkspaceId);
    if (storedCurrentUserId) setAssignedBy(storedCurrentUserId);
  }, []);

  // Load users for assignee dropdown once tenantId & workspaceId are set
  useEffect(() => {
    async function loadUsers() {
      if (!tenantId || !workspaceId) return;
      setLoadingUsers(true);
      setError("");

      try {
        const res = await fetch("/api/users/list", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tenantId, workspaceId })
        });

        const data = await res.json();
        setLoadingUsers(false);

        if (data.success) {
          setUsers(data.users);
          if (data.users.length > 0) {
            setAssigneeId(data.users[0].id);
          }
        } else {
          setError(data.message || "Failed to load users for assignee list");
        }
      } catch (err) {
        setLoadingUsers(false);
        setError("Network error. Please try again.");
      }
    }

    loadUsers();
  }, [tenantId, workspaceId]);

  async function createTask() {
    if (
      !tenantId ||
      !workspaceId ||
      !title ||
      !assignedBy ||
      !assigneeId
    ) {
      setError("All required fields must be filled");
      return;
    }

    setError("");
    setSuccess("");
    setLoading(true);

    // Set default dates if not provided
    const finalFromDate = fromDate || dayjs().format('YYYY-MM-DD');
    const finalDueDate = dueDate || dayjs().add(1, 'day').format('YYYY-MM-DD');

    try {
      const res = await fetch("/api/tasks/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          workspaceId,
          title,
          description,
          status,
          priority,
          fromDate: finalFromDate,
          dueDate: finalDueDate,
          assignedBy,
          assigneeId
        })
      });

      const data = await res.json();
      setLoading(false);

      if (data.success) {
        setSuccess(`Task #${data.task.taskId} created successfully 🎉 (Slack DM sent)`);
        setTitle("");
        setDescription("");
        setStatus("Backlog");
        setPriority("Medium");
        setFromDate(null);
        setDueDate(null);
      } else {
        setError(data.message || "Failed to create task");
      }
    } catch (err) {
      setLoading(false);
      setError("Network error. Please try again.");
    }
  }

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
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
              <TaskAlt sx={{ mr: 1, verticalAlign: "middle" }} />
              Create Task
            </Typography>
            
            <Typography variant="h6" gutterBottom align="center" color="text.secondary">
              Assign a new task to your team member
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

            <Grid container spacing={3}>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Task Title"
                  variant="outlined"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={loading}
                  InputProps={{
                    startAdornment: <TaskAlt sx={{ mr: 1, color: "text.secondary" }} />
                  }}
                />
              </Grid>
              
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Task Description"
                  variant="outlined"
                  multiline
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={loading}
                  helperText="Optional"
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>Status</InputLabel>
                  <Select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    label="Status"
                    disabled={loading}
                  >
                    <MenuItem value="Backlog">Backlog</MenuItem>
                    <MenuItem value="To Do">To Do</MenuItem>
                    <MenuItem value="In Progress">In Progress</MenuItem>
                    <MenuItem value="Done">Done</MenuItem>
                  </Select>
                </FormControl>
              </Grid>

              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>Priority</InputLabel>
                  <Select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    label="Priority"
                    disabled={loading}
                    startAdornment={<Flag sx={{ mr: 1, color: "text.secondary" }} />}
                  >
                    <MenuItem value="Critical">
                      <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        <Flag sx={{ mr: 1, color: 'error.main', fontSize: 16 }} />
                        Critical
                      </Box>
                    </MenuItem>
                    <MenuItem value="High">
                      <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        <Flag sx={{ mr: 1, color: 'warning.main', fontSize: 16 }} />
                        High
                      </Box>
                    </MenuItem>
                    <MenuItem value="Medium">
                      <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        <Flag sx={{ mr: 1, color: 'info.main', fontSize: 16 }} />
                        Medium
                      </Box>
                    </MenuItem>
                    <MenuItem value="Low">
                      <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        <Flag sx={{ mr: 1, color: 'success.main', fontSize: 16 }} />
                        Low
                      </Box>
                    </MenuItem>
                  </Select>
                </FormControl>
              </Grid>

              <Grid item xs={12} sm={6}>
                <DatePicker
                  label="From Date"
                  value={fromDate}
                  onChange={(newValue) => setFromDate(newValue)}
                  disabled={loading}
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      helperText: "Optional (defaults to today)"
                    }
                  }}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <DatePicker
                  label="Due Date"
                  value={dueDate}
                  onChange={(newValue) => setDueDate(newValue)}
                  disabled={loading}
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      helperText: "Optional (defaults to tomorrow)"
                    }
                  }}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                {loadingUsers ? (
                  <Paper sx={{ p: 3, textAlign: "center", bgcolor: "grey.50" }}>
                    <CircularProgress size={24} sx={{ mr: 1 }} />
                    <Typography variant="body2" color="text.secondary">
                      Loading teammates...
                    </Typography>
                  </Paper>
                ) : users.length === 0 ? (
                  <Paper sx={{ p: 3, textAlign: "center", bgcolor: "grey.50" }}>
                    <Typography variant="body2" color="text.secondary">
                      No users found in this workspace. Create users first.
                    </Typography>
                  </Paper>
                ) : (
                  <FormControl fullWidth>
                    <InputLabel>Assign To</InputLabel>
                    <Select
                      value={assigneeId}
                      onChange={(e) => setAssigneeId(e.target.value)}
                      label="Assign To"
                      disabled={loading}
                      startAdornment={<Person sx={{ mr: 1, color: "text.secondary" }} />}
                    >
                      {users.map((u) => (
                        <MenuItem key={u.id} value={u.id}>
                          <Box>
                            <Typography variant="body1">{u.name}</Typography>
                            <Typography variant="body2" color="text.secondary">
                              {u.email}
                            </Typography>
                          </Box>
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                )}
              </Grid>

              <Grid item xs={12}>
                <Button
                  fullWidth
                  variant="contained"
                  size="large"
                  onClick={createTask}
                  disabled={loading || loadingUsers || users.length === 0}
                  startIcon={<Send />}
                >
                  {loading ? "Creating..." : "Create Task"}
                </Button>
              </Grid>
            </Grid>

            <Box sx={{ mt: 4, pt: 3, borderTop: "1px solid", borderColor: "divider" }}>
              <Typography variant="body2" align="center" color="text.secondary">
                Task will be sent via Slack DM to the assignee
              </Typography>
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Container>
    </LocalizationProvider>
  );
}
