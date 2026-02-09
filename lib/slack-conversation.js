import { sendSlackMessage } from "./slack.js";
import { connectDB } from "./db.js";
import User from "./models/user.js";

// In-memory conversation state (in production, use Redis or database)
const conversationState = new Map();

// Conversation steps in order
const CONVERSATION_STEPS = [
    'title',
    'description', 
    'priority',
    'status',
    'assignee',
    'due_date',
    'confirmation'
];

export async function startTaskCreation(context) {
    const { userId, userName, slackUserId, workspaceId, tenantId, channelId, responseUrl } = context;
    
    // Initialize conversation state with consistent string conversion
    const workspaceIdStr = workspaceId.toString();
    const conversationId = `${workspaceIdStr}-${slackUserId}`;
    
    console.log("Starting task creation:", {
        workspaceId: workspaceIdStr,
        slackUserId,
        conversationId
    });
    
    conversationState.set(conversationId, {
        step: 'title',
        taskData: {
            title: '',
            description: '',
            priority: 'Medium',
            status: 'Backlog',
            assigneeId: userId, // Default to creator
            assigneeName: userName,
            dueDate: '',
            fromDate: new Date().toISOString().split('T')[0]
        },
        context: {
            userId,
            userName,
            slackUserId,
            workspaceId,
            tenantId,
            channelId,
            responseUrl
        },
        createdAt: new Date()
    });

    console.log("▶️ Started task creation conversation:", conversationId);

    // Send initial message asking for task title
    const message = {
        text: "Let's create a new task! I'll help you step by step.",
        blocks: [
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: "Let's create a new task! I'll help you step by step."
                }
            },
            {
                type: "divider"
            },
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: "*Task Name:*\nWhat should we call this task?"
                }
            },
            {
                type: "input",
                block_id: "task_title",
                element: {
                    type: "plain_text_input",
                    action_id: "title_input",
                    placeholder: {
                        type: "plain_text",
                        text: "e.g., Fix login page bug"
                    }
                },
                label: {
                    type: "plain_text",
                    text: "Task Title"
                }
            },
            {
                type: "actions",
                block_id: "title_actions",
                elements: [
                    {
                        type: "button",
                        action_id: "submit_title",
                        text: {
                            type: "plain_text",
                            text: "Continue"
                        },
                        style: "primary"
                    },
                    {
                        type: "button",
                        action_id: "cancel_task",
                        text: {
                            type: "plain_text",
                            text: "Cancel"
                        },
                        style: "danger"
                    }
                ]
            }
        ]
    };

    return message;
}

export async function handleConversationResponse(payload) {
    const { user, actions, channel, state } = payload;
    const slackUserId = user.id;
    const workspaceId = await getWorkspaceIdFromUser(slackUserId);
    const conversationId = `${workspaceId}-${slackUserId}`;
    
    console.log("🔍 Conversation lookup:", {
        slackUserId,
        workspaceId,
        conversationId,
        availableConversations: Array.from(conversationState.keys())
    });
    
    const conversation = conversationState.get(conversationId);
    if (!conversation) {
        console.log("✗ Conversation not found for ID:", conversationId);
        return {
            text: "✗ No active task creation found. Please start over with `/create-task`.",
            response_type: "ephemeral"
        };
    }

    const action = actions[0];
    const { action_id, block_id } = action;

    console.log("↻ Handling conversation response:", {
        conversationId,
        step: conversation.step,
        action_id,
        block_id
    });

    // Store the payload state for access in handlers
    conversation.state = state;

    // Handle different actions
    if (action_id === 'cancel_task') {
        conversationState.delete(conversationId);
        return {
            text: "✗ Task creation cancelled.",
            response_type: "ephemeral"
        };
    }

    // Process based on current step
    switch (conversation.step) {
        case 'title':
            return await handleTitleInput(conversation, action, conversationId, state);
        case 'description':
            return await handleDescriptionInput(conversation, action, conversationId, state);
        case 'priority':
            return await handlePrioritySelection(conversation, action, conversationId);
        case 'status':
            return await handleStatusSelection(conversation, action, conversationId);
        case 'assignee':
            return await handleAssigneeSelection(conversation, action, conversationId);
        case 'due_date':
            return await handleDueDateSelection(conversation, action, conversationId, state);
        case 'confirmation':
            return await handleTaskConfirmation(conversation, action, conversationId);
        default:
            return {
                text: "✗ Invalid conversation step. Please start over with `/create-task`.",
                response_type: "ephemeral"
            };
    }
}

async function handleTitleInput(conversation, action, conversationId, state) {
    const { action_id } = action;
    
    if (action_id === 'submit_title') {
        // Extract value from the state object
        const value = state?.values?.task_title?.title_input?.value;
        
        console.log("📝 Title input value:", value);
                    
        if (!value || value.trim() === '') {
            return {
                text: "✗ Task title is required. Please enter a title.",
                response_type: "ephemeral"
            };
        }

        conversation.taskData.title = value.trim();
        conversation.step = 'description';
        
        const message = {
            text: `✓ Got it! "${value.trim()}"`,
            blocks: [
                {
                    type: "section",
                    text: {
                        type: "mrkdwn",
                        text: `✓ Got it! "${value.trim()}"`
                    }
                },
                {
                    type: "divider"
                },
                {
                    type: "section",
                    text: {
                        type: "mrkdwn",
                        text: "📋 *Task Description:*\nWhat are the details? (optional - type \"skip\" to continue)"
                    }
                },
                {
                    type: "input",
                    block_id: "task_description",
                    element: {
                        type: "plain_text_input",
                        action_id: "description_input",
                        placeholder: {
                            type: "plain_text",
                            text: "e.g., Users can't login with Chrome browser"
                        },
                        multiline: true
                    },
                    label: {
                        type: "plain_text",
                        text: "Task Description"
                    }
                },
                {
                    type: "actions",
                    block_id: "description_actions",
                    elements: [
                        {
                            type: "button",
                            action_id: "submit_description",
                            text: {
                                type: "plain_text",
                                text: "Continue"
                            },
                            style: "primary"
                        },
                        {
                            type: "button",
                            action_id: "skip_description",
                            text: {
                                type: "plain_text",
                                text: "Skip"
                            }
                        },
                        {
                            type: "button",
                            action_id: "cancel_task",
                            text: {
                                type: "plain_text",
                                text: "Cancel"
                            },
                            style: "danger"
                        }
                    ]
                }
            ]
        };

        conversationState.set(conversationId, conversation);
        return message;
    }
}

async function handleDescriptionInput(conversation, action, conversationId, state) {
    const { action_id } = action;
    
    if (action_id === 'skip_description') {
        conversation.taskData.description = '';
    } else if (action_id === 'submit_description') {
        // Extract value from the state object
        const value = state?.values?.task_description?.description_input?.value;
        console.log("✓ Description input value:", value);
        conversation.taskData.description = value ? value.trim() : '';
    } else if (action_id === 'cancel_task') {
        conversationState.delete(conversationId);
        return {
            text: "✗ Task creation cancelled.",
            response_type: "ephemeral"
        };
    }

    conversation.step = 'priority';
    
    const message = {
        text: conversation.taskData.description ? "Description added!" : "Skipped description",
        blocks: [
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: conversation.taskData.description ? "Description added!" : "Skipped description"
                }
            },
            {
                type: "divider"
            },
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: "*Priority:*\nSelect priority:"
                }
            },
            {
                type: "actions",
                block_id: "priority_actions",
                elements: [
                    {
                        type: "button",
                        action_id: "priority_critical",
                        text: {
                            type: "plain_text",
                            text: "Critical"
                        }
                    },
                    {
                        type: "button",
                        action_id: "priority_high",
                        text: {
                            type: "plain_text",
                            text: "High"
                        }
                    },
                    {
                        type: "button",
                        action_id: "priority_medium",
                        text: {
                            type: "plain_text",
                            text: "Medium"
                        }
                    },
                    {
                        type: "button",
                        action_id: "priority_low",
                        text: {
                            type: "plain_text",
                            text: "Low"
                        }
                    }
                ]
            }
        ]
    };

    console.log("📝 Description step message:", JSON.stringify(message, null, 2));
    conversationState.set(conversationId, conversation);
    return message;
}

async function handlePrioritySelection(conversation, action, conversationId) {
    const { action_id } = action;
    
    console.log("🔍 Priority selection debug:", {
        action_id,
        action,
        conversationId
    });
    
    const priorityMap = {
        'priority_critical': 'Critical',
        'priority_high': 'High',
        'priority_medium': 'Medium',
        'priority_low': 'Low'
    };

    if (!priorityMap[action_id]) {
        console.error("✗ Invalid priority action_id:", action_id);
        console.error("✗ Available action_ids:", Object.keys(priorityMap));
        return {
            text: "✗ Invalid priority selection. Please try again.",
            response_type: "ephemeral"
        };
    }

    conversation.taskData.priority = priorityMap[action_id];
    conversation.step = 'status';
    console.log("✓ Priority set successfully:", {
        priority: conversation.taskData.priority,
        nextStep: conversation.step
    });
    
    const message = {
        text: `Priority set to ${priorityMap[action_id]}!`,
        blocks: [
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: `Priority set to ${priorityMap[action_id]}!`
                }
            },
            {
                type: "divider"
            },
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: "*Status:*\nSelect status:"
                }
            },
            {
                type: "actions",
                block_id: "status_actions",
                elements: [
                    {
                        type: "button",
                        action_id: "status_backlog",
                        text: {
                            type: "plain_text",
                            text: "Backlog"
                        }
                    },
                    {
                        type: "button",
                        action_id: "status_todo",
                        text: {
                            type: "plain_text",
                            text: "To Do"
                        }
                    },
                    {
                        type: "button",
                        action_id: "status_in_progress",
                        text: {
                            type: "plain_text",
                            text: "In Progress"
                        }
                    },
                    {
                        type: "button",
                        action_id: "status_done",
                        text: {
                            type: "plain_text",
                            text: "Done"
                        }
                    }
                ]
            }
        ]
    };

    conversationState.set(conversationId, conversation);
    return message;
}

async function handleStatusSelection(conversation, action, conversationId) {
    const { action_id } = action;
    
    const statusMap = {
        'status_backlog': 'Backlog',
        'status_todo': 'To Do',
        'status_in_progress': 'In Progress',
        'status_done': 'Done'
    };

    conversation.taskData.status = statusMap[action_id];
    conversation.step = 'assignee';
    
    // Get workspace users for assignee selection
    const users = await getWorkspaceUsers(conversation.context.workspaceId);
    const userButtons = users.slice(0, 5).map(user => ({
        type: "button",
        action_id: `assignee_${user._id}`,
        text: {
            type: "plain_text",
            text: `${user.name}`
        }
    }));

    const message = {
        text: `✓ Status set to ${statusMap[action_id]}!`,
        blocks: [
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: `✓ Status set to ${statusMap[action_id]}!`
                }
            },
            {
                type: "divider"
            },
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: "👥 *Assignee:*\nWho should work on this?"
                }
            },
            {
                type: "actions",
                block_id: "assignee_actions",
                elements: userButtons
            }
        ]
    };

    conversationState.set(conversationId, conversation);
    return message;
}

async function handleAssigneeSelection(conversation, action, conversationId) {
    const { action_id } = action;
    
    if (action_id.startsWith('assignee_')) {
        const assigneeId = action_id.replace('assignee_', '');
        await connectDB();
        const assignee = await User.findById(assigneeId);
        
        if (assignee) {
            conversation.taskData.assigneeId = assignee._id;
            conversation.taskData.assigneeName = assignee.name;
            conversation.step = 'due_date';
            
            const message = {
                text: `✓ Assigned to ${assignee.name}!`,
                blocks: [
                    {
                        type: "section",
                        text: {
                            type: "mrkdwn",
                            text: `✓ Assigned to ${assignee.name}!`
                        }
                    },
                    {
                        type: "divider"
                    },
                    {
                        type: "section",
                        text: {
                            type: "mrkdwn",
                            text: "*Due Date:*\nSelect a due date from the calendar:"
                        }
                    },
                    {
                        type: "input",
                        block_id: "task_due_date",
                        element: {
                            type: "datepicker",
                            action_id: "due_date_input",
                            placeholder: {
                                type: "plain_text",
                                text: "Select a date"
                            },
                            initial_date: new Date().toISOString().split('T')[0]
                        },
                        label: {
                            type: "plain_text",
                            text: "Due Date"
                        }
                    },
                    {
                        type: "actions",
                        block_id: "due_date_actions",
                        elements: [
                            {
                                type: "button",
                                action_id: "skip_due_date",
                                text: {
                                    type: "plain_text",
                                    text: "No Due Date"
                                }
                            },
                            {
                                type: "button",
                                action_id: "cancel_task",
                                text: {
                                    type: "plain_text",
                                    text: "Cancel"
                                },
                                style: "danger"
                            }
                        ]
                    }
                ]
            };

            conversationState.set(conversationId, conversation);
            return message;
        }
    }
}

async function handleDueDateSelection(conversation, action, conversationId, state) {
    const { action_id } = action;
    
    if (action_id === 'skip_due_date') {
        conversation.taskData.dueDate = '';
    } else if (action_id === 'due_date_input') {
        // Extract date from datepicker response
        const selectedDate = state?.values?.task_due_date?.due_date_input?.selected_date;
        if (selectedDate) {
            conversation.taskData.dueDate = selectedDate;
        } else {
            return {
                text: "✗ Please select a valid date from the calendar.",
                response_type: "ephemeral"
            };
        }
    } else if (action_id === 'cancel_task') {
        conversationState.delete(conversationId);
        return {
            text: "✗ Task creation cancelled.",
            response_type: "ephemeral"
        };
    }

    conversation.step = 'confirmation';
    
    const message = {
        text: `✓ Due date set to ${conversation.taskData.dueDate || 'No due date'}!`,
        blocks: [
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: `✓ Due date set to ${conversation.taskData.dueDate || 'No due date'}!`
                }
            },
            {
                type: "divider"
            },
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: "� *Review Task Details:*"
                }
            },
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: `📋 *Task:* ${conversation.taskData.title}\n${conversation.taskData.description ? `📝 *Description:* ${conversation.taskData.description}\n` : ''}⚡ *Priority:* ${conversation.taskData.priority}\n📊 *Status:* ${conversation.taskData.status}\n👤 *Assigned to:* ${conversation.taskData.assigneeName}\n📅 *Due Date:* ${conversation.taskData.dueDate || 'No due date'}`
                }
            },
            {
                type: "actions",
                block_id: "confirmation_actions",
                elements: [
                    {
                        type: "button",
                        action_id: "confirm_task",
                        text: {
                            type: "plain_text",
                            text: "✓ Create Task"
                        },
                        style: "primary"
                    },
                    {
                        type: "button",
                        action_id: "edit_task",
                        text: {
                            type: "plain_text",
                            text: "✏ Edit"
                        }
                    },
                    {
                        type: "button",
                        action_id: "cancel_task",
                        text: {
                            type: "plain_text",
                            text: "✗ Cancel"
                        },
                        style: "danger"
                    }
                ]
            }
        ]
    };

    conversationState.set(conversationId, conversation);
    return message;
}

async function handleTaskConfirmation(conversation, action, conversationId) {
    const { action_id } = action;
    
    if (action_id === 'confirm_task') {
        // Create the task using existing API
        const taskData = {
            ...conversation.taskData,
            tenantId: conversation.context.tenantId,
            workspaceId: conversation.context.workspaceId,
            assignedBy: conversation.context.userId
        };

        try {
            const response = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/tasks/create`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(taskData)
            });

            const result = await response.json();
            
            if (result.success) {
                conversationState.delete(conversationId);
                
                const message = {
                    text: `🎉 Task #${result.task.taskId} created successfully!`,
                    blocks: [
                        {
                            type: "section",
                            text: {
                                type: "mrkdwn",
                                text: `🎉 *Task Created Successfully!*\n📋 Task #${result.task.taskId}: ${result.task.title}\n👤 Assigned to: ${conversation.taskData.assigneeName}\n⚡ Priority: ${conversation.taskData.priority} | 📊 Status: ${conversation.taskData.status}\n📅 Due: ${conversation.taskData.dueDate || 'No due date'}\n🔗 View on dashboard: ${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/dashboard\n\n[Slack DM sent to ${conversation.taskData.assigneeName}]`
                            }
                        }
                    ]
                };

                return message;
            } else {
                return {
                    text: `❌ Failed to create task: ${result.message}`,
                    response_type: "ephemeral"
                };
            }
        } catch (error) {
            console.error("❌ Task creation error:", error);
            return {
                text: "❌ Failed to create task. Please try again.",
                response_type: "ephemeral"
            };
        }
    } else if (action_id === 'edit_task') {
        // Reset to first step for editing
        conversation.step = 'title';
        conversationState.set(conversationId, conversation);
        return await startTaskCreation(conversation.context);
    } else if (action_id === 'cancel_task') {
        conversationState.delete(conversationId);
        return {
            text: "✗ Task creation cancelled.",
            response_type: "ephemeral"
        };
    }
}

// Helper functions
async function getWorkspaceIdFromUser(slackUserId) {
    await connectDB();
    const user = await User.findOne({ slackUserId });
    const workspaceId = user?.workspaceId;
    return workspaceId ? workspaceId.toString() : null;
}

async function getWorkspaceUsers(workspaceId) {
    await connectDB();
    return await User.find({ workspaceId }).select('_id name email');
}

function parseDateInput(input) {
    if (!input) return null;
    
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const nextWeek = new Date(today);
    nextWeek.setDate(nextWeek.getDate() + 7);
    
    const dateMap = {
        'today': today.toISOString().split('T')[0],
        'tomorrow': tomorrow.toISOString().split('T')[0],
        'next week': nextWeek.toISOString().split('T')[0]
    };
    
    const normalizedInput = input.toLowerCase().trim();
    
    if (dateMap[normalizedInput]) {
        return dateMap[normalizedInput];
    }
    
    // Try to parse YYYY-MM-DD
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (dateRegex.test(input)) {
        return input;
    }
    
    return null;
}

// Clean up old conversations (run periodically)
export function cleanupOldConversations() {
    const now = new Date();
    for (const [id, conversation] of conversationState.entries()) {
        const age = now - conversation.createdAt;
        if (age > 24 * 60 * 60 * 1000) { // 24 hours
            conversationState.delete(id);
        }
    }
}
