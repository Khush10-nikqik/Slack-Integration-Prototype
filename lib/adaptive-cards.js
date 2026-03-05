// Adaptive Card templates for Teams integration

// Helper function to get users in tenant for dropdown
export async function getTenantUsers(tenantId) {
  try {
    const User = (await import('./models/user.js')).default;
    const users = await User.find({ 
      tenantId: tenantId,
      email: { $not: /@teams\.local$/ } // Exclude @teams.local emails
    })
      .select('name email')
      .sort({ name: 1 });
    
    return users.map(user => ({
      title: user.name,
      value: user.email
    }));
  } catch (error) {
    console.error('Error fetching tenant users:', error);
    return [];
  }
}

export const getTaskCreationCard = (tenantId, teamsUserId, availableUsers = []) => ({
  type: "AdaptiveCard",
  version: "1.5",
  body: [
    {
      type: "TextBlock",
      text: "📝 Create New Task",
      size: "large",
      weight: "bolder",
      color: "accent"
    },
    {
      type: "TextBlock",
      text: "Fill in the details below to create a new task",
      wrap: true,
      color: "default"
    },
    {
      type: "Input.Text",
      id: "title",
      placeholder: "Task title...",
      maxLength: 100,
     isRequired: true,
      label: "Title *"
    },
    {
      type: "Input.Text",
      id: "description",
      placeholder: "Task description...",
      isMultiline: true,
      maxLength: 500,
      label: "Description"
    },
    {
      type: "Input.ChoiceSet",
      id: "priority",
      label: "Priority",
      placeholder: "Select priority",
      choices: [
        { title: "Critical", value: "Critical" },
        { title: "High", value: "High" },
        { title: "Medium", value: "Medium" },
        { title: "Low", value: "Low" }
      ],
      value: "Medium"
    },
    {
      type: "Input.ChoiceSet",
      id: "status",
      label: "Status",
      placeholder: "Select status",
      choices: [
        { title: "Backlog", value: "Backlog" },
        { title: "To Do", value: "To Do" },
        { title: "In Progress", value: "In Progress" },
        { title: "Done", value: "Done" }
      ],
      value: "Backlog"
    },
    {
      type: "Input.Date",
      id: "dueDate",
      label: "Due Date",
      placeholder: "Select due date"
    },
    {
      type: "Input.Date",
      id: "fromDate",
      label: "Start Date",
      placeholder: "Select start date"
    },
    {
      type: "Input.ChoiceSet",
      id: "assigneeEmail",
      label: "Assignee",
      placeholder: "Select assignee",
      choices: availableUsers.length > 0 ? availableUsers : [
        { title: "No users available", value: "" }
      ]
    }
  ],
  actions: [
    {
      type: "Action.Submit",
      title: "Create Task",
      data: {
        type: "taskCreation",
        tenantId: tenantId,
        teamsUserId: teamsUserId,
        action: "create"
      }
    },
    {
      type: "Action.Submit",
      title: "Cancel",
      data: {
        type: "taskCreation",
        action: "cancel"
      }
    }
  ]
});

export const getPrefilledTaskCreationCard = (taskData, tenantId, teamsUserId, availableUsers = []) => {
  // Find matching user email for extracted assignee name
  let assigneeEmail = "";
  if (taskData.assignee) {
    const matchingUser = availableUsers.find(user => 
      user.title.toLowerCase().includes(taskData.assignee.toLowerCase()) ||
      taskData.assignee.toLowerCase().includes(user.title.toLowerCase())
    );
    assigneeEmail = matchingUser ? matchingUser.value : "";
  }

  return ({
  type: "AdaptiveCard",
  version: "1.5",
  body: [
    {
      type: "TextBlock",
      text: "AI-Extracted Task Details",
      size: "large",
      weight: "bolder",
      color: "accent"
    },
    {
      type: "TextBlock",
      text: "I've extracted the following information from your message. Please review and edit if needed:",
      wrap: true,
      color: "default"
    },
    {
      type: "Input.Text",
      id: "title",
      placeholder: "Task title...",
      maxLength: 100,
      isRequired: true,
      label: "Title *",
      value: taskData.title || ""
    },
    {
      type: "Input.Text",
      id: "description",
      placeholder: "Task description...",
      isMultiline: true,
      maxLength: 500,
      label: "Description",
      value: taskData.description || ""
    },
    {
      type: "Input.ChoiceSet",
      id: "priority",
      label: "Priority",
      placeholder: "Select priority",
      choices: [
        { title: "Critical", value: "Critical" },
        { title: "High", value: "High" },
        { title: "Medium", value: "Medium" },
        { title: "Low", value: "Low" }
      ],
      value: taskData.priority || "Medium"
    },
    {
      type: "Input.ChoiceSet",
      id: "status",
      label: "Status",
      placeholder: "Select status",
      choices: [
        { title: "Backlog", value: "Backlog" },
        { title: "To Do", value: "To Do" },
        { title: "In Progress", value: "In Progress" },
        { title: "Done", value: "Done" }
      ],
      value: "Backlog"
    },
    {
      type: "Input.Date",
      id: "dueDate",
      label: "Due Date",
      placeholder: "Select due date",
      value: taskData.dueDate || ""
    },
    {
      type: "Input.Date",
      id: "fromDate",
      label: "Start Date",
      placeholder: "Select start date",
      value: taskData.fromDate || ""
    },
    {
      type: "Input.ChoiceSet",
      id: "assigneeEmail",
      label: "Assignee",
      placeholder: "Select assignee",
      choices: availableUsers.length > 0 ? availableUsers : [
        { title: "No users available", value: "" }
      ],
      value: assigneeEmail
    }
  ],
  actions: [
    {
      type: "Action.Submit",
      title: "Create Task",
      data: {
        type: "taskCreation",
        tenantId: tenantId,
        teamsUserId: teamsUserId,
        action: "create"
      }
    },
    {
      type: "Action.Submit",
      title: "Cancel",
      data: {
        type: "taskCreation",
        action: "cancel"
      }
    }
  ]
});

};

export const getTaskConfirmationCard = (taskData) => ({
  type: "AdaptiveCard",
  version: "1.5",
  body: [
    {
      type: "TextBlock",
      text: "✅ Task Created Successfully!",
      size: "large",
      weight: "bolder",
      color: "good"
    },
    {
      type: "TextBlock",
      text: `Task ID: #${taskData.taskId.replace('teams-', '')}`,
      weight: "bolder",
      spacing: "small",
      color: "default"
    },
    {
      type: "FactSet",
      facts: [
        { title: "Title", value: taskData.title },
        { title: "Priority", value: taskData.priority },
        { title: "Status", value: taskData.status },
        ...(taskData.dueDate ? [{ title: "Due Date", value: taskData.dueDate }] : []),
        ...(taskData.fromDate ? [{ title: "Start Date", value: taskData.fromDate }] : []),
        ...(taskData.assigneeEmail ? [{ title: "Assignee", value: taskData.assigneeEmail }] : [])
      ]
    },
    {
      type: "TextBlock",
      text: taskData.description || "No description provided",
      wrap: true,
      spacing: "medium"
    }
  ],
  actions: [
    {
      type: "Action.OpenUrl",
      title: "View Task Dashboard",
      url: `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3001'}/dashboard`
    }
  ]
});

export const getHelpCard = () => ({
  type: "AdaptiveCard",
  version: "1.5",
  body: [
    {
      type: "TextBlock",
      text: "Task Bot Help",
      size: "large",
      weight: "bolder",
      color: "accent"
    },
    {
      type: "TextBlock",
      text: "Available commands:",
      wrap: true,
      weight: "bolder"
    },
    {
      type: "TextBlock",
      text: "• **create task** - Show task creation form\n• **help** - Show this help message\n• \n\nYou can also send a simple message to create a quick task:",
      wrap: true
    },
    {
      type: "TextBlock",
      text: "Example:\nFix login bug\nPriority: High\nDue: tomorrow",
      wrap: true,
      fontType: "monospace"
    },
    {
      type: "TextBlock",
      text: "💡 **Note:** Only work-related tasks are supported.",
      wrap: true,
      color: "default",
      spacing: "medium"
    }
  ]
});
