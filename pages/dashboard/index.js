import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import {
  Container,
  Card,
  CardContent,
  Button,
  Typography,
  Box,
  Alert,
  Grid,
  Paper,
  Chip,
  Avatar,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  IconButton
} from "@mui/material";
import {
  Dashboard,
  TaskAlt,
  Person,
  Business,
  Workspaces,
  Add,
  Logout,
  Assignment,
  Flag,
  Edit,
  Close
} from "@mui/icons-material";
import NotificationSettings from "../../components/NotificationSettings";

export default function UserDashboard() {
  const router = useRouter();

  const [tenantId, setTenantId] = useState("");
  const [workspaceId, setWorkspaceId] = useState("");
  const [userId, setUserId] = useState("");
  const [userName, setUserName] = useState("");
  const [tasks, setTasks] = useState([]);
  const [realtimeEnabled, setRealtimeEnabled] = useState(false);
  const [newTaskNotification, setNewTaskNotification] = useState("");
  const [taskStats, setTaskStats] = useState({
    total: 0,
    completed: 0,
    overdue: 0,
    inProgress: 0,
    todo: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [editForm, setEditForm] = useState({
    title: "",
    description: "",
    status: "",
    priority: "",
    dueDate: ""
  });
  const [updateLoading, setUpdateLoading] = useState(false);
  const [notificationDialogOpen, setNotificationDialogOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const storedTenantId = window.sessionStorage.getItem("tenantId");
    const storedWorkspaceId = window.sessionStorage.getItem("workspaceId");
    const storedUserId = window.sessionStorage.getItem("userId");
    const storedUserName = window.sessionStorage.getItem("userName");

    if (!storedTenantId || !storedUserId) {
      router.replace("/signin");
      return;
    }

    setTenantId(storedTenantId);
    setWorkspaceId(storedWorkspaceId);
    setUserId(storedUserId);
    setUserName(storedUserName);

    loadTasks(storedTenantId, storedWorkspaceId, storedUserId);
    
    // 🚀 Start real-time connection
    if (storedTenantId && storedWorkspaceId && storedUserId) {
      connectRealtime(storedTenantId, storedWorkspaceId, storedUserId);
    }
  }, []);

  // 🚀 Real-time connection function
  function connectRealtime(tId, wId, uId) {
    if (typeof window === "undefined") return;

    try {
      const eventSource = new EventSource(
        `/api/tasks/realtime?tenantId=${tId}&workspaceId=${wId}&userId=${uId}`
      );

      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          console.log("📡 Real-time update received:", data);

          if (data.type === 'task_update' && data.action === 'created') {
            // Show notification
            setNewTaskNotification(`🎉 New task created: #${data.task.taskId} - ${data.task.title}`);
            
            // Reload tasks to get the latest data
            loadTasks(tId, wId, uId);
            
            // Clear notification after 5 seconds
            setTimeout(() => setNewTaskNotification(""), 5000);
          }
        } catch (error) {
          console.error("❌ Error parsing real-time update:", error);
        }
      };

      eventSource.onerror = (error) => {
        console.error("❌ Real-time connection error:", error);
        setRealtimeEnabled(false);
      };

      eventSource.onopen = () => {
        console.log("✅ Real-time connection established");
        setRealtimeEnabled(true);
      };

      // Cleanup on unmount
      return () => {
        eventSource.close();
      };
    } catch (error) {
      console.error("❌ Failed to establish real-time connection:", error);
      setRealtimeEnabled(false);
    }
  }

  function calculateTaskStats(taskList) {
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    
    const stats = {
      total: taskList.length,
      completed: taskList.filter(task => task.status === 'Done').length,
      inProgress: taskList.filter(task => task.status === 'In Progress').length,
      todo: taskList.filter(task => task.status === 'To Do').length,
      overdue: taskList.filter(task => 
        task.status !== 'Done' && 
        task.dueDate && 
        task.dueDate < today
      ).length
    };
    
    setTaskStats(stats);
  }

  async function loadTasks(tId, wId, uId) {
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/tasks/list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          tenantId: tId, 
          workspaceId: wId, 
          userId: uId 
        })
      });

      const data = await res.json();
      setLoading(false);

      if (data.success) {
        setTasks(data.tasks || []);
        calculateTaskStats(data.tasks || []);
      } else {
        setError(data.message || "Failed to load tasks");
      }
    } catch (err) {
      setLoading(false);
      setError("Network error. Please try again.");
    }
  }

  function handleLogout() {
    if (typeof window !== "undefined") {
      window.sessionStorage.clear();
    }
    router.push("/signin");
  }

  function handleEditTask(task) {
    setEditingTask(task);
    setEditForm({
      title: task.title || "",
      description: task.description || "",
      status: task.status || "Backlog",
      priority: task.priority || "Medium",
      dueDate: task.dueDate || ""
    });
    setEditDialogOpen(true);
  }

  function handleCloseEditDialog() {
    setEditDialogOpen(false);
    setEditingTask(null);
    setEditForm({
      title: "",
      description: "",
      status: "",
      priority: "",
      dueDate: ""
    });
  }

  async function handleUpdateTask() {
    if (!editingTask) return;

    setUpdateLoading(true);
    try {
      const res = await fetch("/api/tasks/update", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskId: editingTask.id,
          ...editForm,
          tenantId,
          workspaceId,
          userId
        })
      });

      const data = await res.json();
      setUpdateLoading(false);

      if (data.success) {
        // Update the task in the local state
        setTasks(prevTasks => {
          const updatedTasks = prevTasks.map(task => 
            task.id === editingTask.id ? data.task : task
          );
          calculateTaskStats(updatedTasks);
          return updatedTasks;
        });
        handleCloseEditDialog();
        setError("");
      } else {
        setError(data.message || "Failed to update task");
      }
    } catch (err) {
      setUpdateLoading(false);
      setError("Network error. Please try again.");
    }
  }

  function handleEditFormChange(field, value) {
    setEditForm(prev => ({
      ...prev,
      [field]: value
    }));
  }

  function getStatusColor(status) {
    switch (status) {
      case "Done": return "success";
      case "In Progress": return "warning";
      case "To Do": return "info";
      case "Backlog": return "default";
      default: return "default";
    }
  }

  function getPriorityColor(priority) {
    switch (priority) {
      case "Critical": return "error";
      case "High": return "warning";
      case "Medium": return "info";
      case "Low": return "success";
      default: return "default";
    }
  }

  function formatDate(dateString) {
    if (!dateString) return "No due date";
    return dateString; // Return as-is since it's now text
  }

  return (
    <Container maxWidth="lg">
      <Box sx={{ py: 4 }}>
        {/* Header */}
        <Paper sx={{ p: 3, mb: 4, background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)" }}>
          <Grid container alignItems="center" justifyContent="space-between">
            <Grid item>
              <Typography variant="h4" component="h1" color="white" fontWeight="bold">
                <Dashboard sx={{ mr: 2, verticalAlign: "middle" }} />
                User Dashboard
              </Typography>
              <Typography variant="h6" color="rgba(255,255,255,0.9)">
                Welcome back, {userName}!
              </Typography>
            </Grid>
            <Grid item>
              <Button
                variant="outlined"
                color="inherit"
                onClick={handleLogout}
                startIcon={<Logout />}
              >
                Logout
              </Button>
            </Grid>
          </Grid>
        </Paper>

        {error && (
          <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError("")}>
            {error}
          </Alert>
        )}

        {newTaskNotification && (
          <Alert severity="success" sx={{ mb: 3 }} onClose={() => setNewTaskNotification("")}>
            {newTaskNotification}
          </Alert>
        )}

        {/* Real-time status indicator */}
        <Box sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box sx={{ 
            width: 8, 
            height: 8, 
            borderRadius: '50%', 
            bgcolor: realtimeEnabled ? 'success.main' : 'grey.400' 
          }} />
          <Typography variant="caption" color="text.secondary">
            {realtimeEnabled ? 'Real-time updates enabled' : 'Real-time updates disabled'}
          </Typography>
        </Box>

        <Grid container spacing={4}>
          {/* Quick Actions */}
          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Quick Actions
                </Typography>
                <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <Button
                    fullWidth
                    variant="contained"
                    startIcon={<Add />}
                    onClick={() => router.push("/tasks/create")}
                  >
                    Create New Task
                  </Button>
                  <Button
                    fullWidth
                    variant="outlined"
                    startIcon={<Person />}
                    onClick={() => router.push("/users/create")}
                  >
                    Create User
                  </Button>
                  <Button
                    fullWidth
                    variant="outlined"
                    startIcon={<Person />}
                    onClick={() => router.push("/users")}
                  >
                    Manage Users
                  </Button>
                  <Button
                    fullWidth
                    variant="outlined"
                    startIcon={<Workspaces />}
                    onClick={() => router.push("/workspaces")}
                  >
                    Switch Workspace
                  </Button>
                  <Button
                    fullWidth
                    variant="outlined"
                    startIcon={<Dashboard />}
                    onClick={() => setNotificationDialogOpen(true)}
                  >
                    Notification Settings
                  </Button>
                </Box>
              </CardContent>
            </Card>
          </Grid>

          {/* Task Summary */}
          <Grid item xs={12} md={8}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  <Assignment sx={{ mr: 1, verticalAlign: "middle" }} />
                  Your Tasks
                </Typography>

                {loading ? (
                  <Box sx={{ textAlign: "center", py: 4 }}>
                    <Typography>Loading tasks...</Typography>
                  </Box>
                ) : tasks.length === 0 ? (
                  <Box sx={{ textAlign: "center", py: 4 }}>
                    <Typography color="text.secondary">
                      No tasks assigned to you yet.
                    </Typography>
                    <Button
                      variant="contained"
                      startIcon={<Add />}
                      onClick={() => router.push("/tasks/create")}
                      sx={{ mt: 2 }}
                    >
                      Create Your First Task
                    </Button>
                  </Box>
                ) : (
                  <List>
                    {tasks.map((task, index) => (
                      <Box key={task.id}>
                        <ListItem>
                          <ListItemIcon>
                            <TaskAlt color="primary" />
                          </ListItemIcon>
                          <ListItemText
                            primary={
                              <Box>
                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                  <Typography variant="h6" component="div">
                                    #{task.taskId || 'N/A'} - {task.title}
                                  </Typography>
                                  <IconButton
                                    size="small"
                                    onClick={() => handleEditTask(task)}
                                    color="primary"
                                  >
                                    <Edit />
                                  </IconButton>
                                </Box>
                                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                                  {task.description}
                                </Typography>
                                <Box sx={{ mt: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                                  <Chip
                                    label={task.status || "Backlog"}
                                    size="small"
                                    color={getStatusColor(task.status)}
                                  />
                                  <Chip
                                    label={task.priority || "Medium"}
                                    size="small"
                                    color={getPriorityColor(task.priority)}
                                    icon={<Flag sx={{ fontSize: 14 }} />}
                                  />
                                  <Chip
                                    label={formatDate(task.dueDate)}
                                    size="small"
                                    variant="outlined"
                                  />
                                </Box>
                              </Box>
                            }
                            secondary={
                              <Typography variant="caption" color="text.secondary" sx={{ mt: 1 }}>
                                Assigned to: {task.assigneeName || "You"}
                              </Typography>
                            }
                          />
                        </ListItem>
                        {index < tasks.length - 1 && <Divider />}
                      </Box>
                    ))}
                  </List>
                )}
              </CardContent>
            </Card>
          </Grid>

          {/* Session Info */}
          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Session Information
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6} md={2}>
                    <Paper sx={{ p: 2, textAlign: "center" }}>
                      <Business color="primary" />
                      <Typography variant="body2" color="text.secondary">
                        Tenant ID
                      </Typography>
                      <Typography variant="body1" fontWeight="bold">
                        {tenantId?.slice(0, 8)}...
                      </Typography>
                    </Paper>
                  </Grid>
                  <Grid item xs={12} sm={6} md={2}>
                    <Paper sx={{ p: 2, textAlign: "center" }}>
                      <Workspaces color="primary" />
                      <Typography variant="body2" color="text.secondary">
                        Workspace ID
                      </Typography>
                      <Typography variant="body1" fontWeight="bold">
                        {workspaceId?.slice(0, 8)}...
                      </Typography>
                    </Paper>
                  </Grid>
                  <Grid item xs={12} sm={6} md={2}>
                    <Paper sx={{ p: 2, textAlign: "center" }}>
                      <Person color="primary" />
                      <Typography variant="body2" color="text.secondary">
                        User ID
                      </Typography>
                      <Typography variant="body1" fontWeight="bold">
                        {userId?.slice(0, 8)}...
                      </Typography>
                    </Paper>
                  </Grid>
                  <Grid item xs={12} sm={6} md={2}>
                    <Paper sx={{ p: 2, textAlign: "center", bgcolor: "primary.light", color: "white" }}>
                      <TaskAlt sx={{ color: "white" }} />
                      <Typography variant="body2" sx={{ color: "white" }}>
                        Total Tasks
                      </Typography>
                      <Typography variant="body1" fontWeight="bold" sx={{ color: "white" }}>
                        {taskStats.total}
                      </Typography>
                    </Paper>
                  </Grid>
                  <Grid item xs={12} sm={6} md={2}>
                    <Paper sx={{ p: 2, textAlign: "center", bgcolor: "success.light", color: "white" }}>
                      <TaskAlt sx={{ color: "white" }} />
                      <Typography variant="body2" sx={{ color: "white" }}>
                        Completed
                      </Typography>
                      <Typography variant="body1" fontWeight="bold" sx={{ color: "white" }}>
                        {taskStats.completed}
                      </Typography>
                    </Paper>
                  </Grid>
                  <Grid item xs={12} sm={6} md={2}>
                    <Paper sx={{ p: 2, textAlign: "center", bgcolor: "error.light", color: "white" }}>
                      <Flag sx={{ color: "white" }} />
                      <Typography variant="body2" sx={{ color: "white" }}>
                        Overdue ⚠️
                      </Typography>
                      <Typography variant="body1" fontWeight="bold" sx={{ color: "white" }}>
                        {taskStats.overdue}
                      </Typography>
                    </Paper>
                  </Grid>
                </Grid>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Box>

      {/* Edit Task Dialog */}
      <Dialog open={editDialogOpen} onClose={handleCloseEditDialog} maxWidth="md" fullWidth>
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Typography variant="h6">Edit Task</Typography>
            <IconButton onClick={handleCloseEditDialog} size="small">
              <Close />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, pt: 1 }}>
            <TextField
              label="Task Title"
              value={editForm.title}
              onChange={(e) => handleEditFormChange('title', e.target.value)}
              fullWidth
              required
            />
            
            <TextField
              label="Description"
              value={editForm.description}
              onChange={(e) => handleEditFormChange('description', e.target.value)}
              fullWidth
              multiline
              rows={3}
            />
            
            <Box sx={{ display: 'flex', gap: 2 }}>
              <TextField
                label="Status"
                value={editForm.status}
                onChange={(e) => handleEditFormChange('status', e.target.value)}
                select
                fullWidth
              >
                <MenuItem value="Backlog">Backlog</MenuItem>
                <MenuItem value="To Do">To Do</MenuItem>
                <MenuItem value="In Progress">In Progress</MenuItem>
                <MenuItem value="Done">Done</MenuItem>
              </TextField>
              
              <TextField
                label="Priority"
                value={editForm.priority}
                onChange={(e) => handleEditFormChange('priority', e.target.value)}
                select
                fullWidth
              >
                <MenuItem value="Critical">Critical</MenuItem>
                <MenuItem value="High">High</MenuItem>
                <MenuItem value="Medium">Medium</MenuItem>
                <MenuItem value="Low">Low</MenuItem>
              </TextField>
            </Box>
            
            <TextField
              label="Due Date"
              value={editForm.dueDate}
              onChange={(e) => handleEditFormChange('dueDate', e.target.value)}
              fullWidth
              placeholder="e.g., 2024-12-31"
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseEditDialog} disabled={updateLoading}>
            Cancel
          </Button>
          <Button 
            onClick={handleUpdateTask} 
            variant="contained" 
            disabled={updateLoading || !editForm.title}
          >
            {updateLoading ? 'Updating...' : 'Update Task'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Notification Settings Dialog */}
      <Dialog open={notificationDialogOpen} onClose={() => setNotificationDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Typography variant="h6">Notification Settings</Typography>
            <IconButton onClick={() => setNotificationDialogOpen(false)} size="small">
              <Close />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          <NotificationSettings workspaceId={workspaceId} tenantId={tenantId} />
        </DialogContent>
      </Dialog>
    </Container>
  );
}
