/**
 * Slack Conversation Management Module
 * 
 * This module handles the complete conversation flow for task creation
 * within Slack. It manages multi-step conversations, natural language
 * processing integration, and interactive UI components.
 * 
 * Key Features:
 * - Multi-step task creation conversations
 * - Natural language task extraction and confirmation
 * - Interactive editing of task fields
 * - In-memory conversation state management
 * - Rich Slack block kit UI components
 * 
 * Architecture:
 * - Uses in-memory Map for conversation state (production should use Redis/DB)
 * - State machine pattern for conversation flow
 * - Modular handlers for each conversation step
 * - Comprehensive error handling and logging
 */

import { sendSlackMessage } from "./slack.js";
import { connectDB } from "./db.js";
import User from "./models/user.js";

// In-memory conversation state (in production, use Redis or database)
// Key format: "workspaceId-slackUserId"
// Value: Conversation object with step, taskData, context, and metadata
const conversationState = new Map();

// Conversation steps in order - defines the linear flow of task creation
const CONVERSATION_STEPS = [
    'title',        // Step 1: Collect task title
    'description',  // Step 2: Collect task description
    'priority',     // Step 3: Select priority level
    'status',       // Step 4: Select initial status
    'assignee',     // Step 5: Choose assignee
    'due_date',     // Step 6: Set due date (optional)
    'confirmation'  // Step 7: Final review and creation
];

/**
 * Displays the edit menu for modifying task fields
 * 
 * This function creates an interactive menu that allows users to
 * edit any field of a task before final creation. It shows current
 * values and provides buttons for each editable field.
 * 
 * @param {Object} conversation - The current conversation state object
 * @param {string} conversationId - Unique identifier for the conversation
 * @returns {Object} Slack message payload with edit menu UI
 */
async function showEditMenu(conversation, conversationId) {
    conversation.step = 'edit_menu';
    conversationState.set(conversationId, conversation);
    
    const message = {
        text: "Which field would you like to edit?",
        blocks: [
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: " *Select a field to edit:*"
                }
            },
            {
                type: "divider"
            },
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: `Current Task Details:\nTitle: ${conversation.taskData.title}\n${conversation.taskData.description ? `Description: ${conversation.taskData.description}\n` : ''}Priority: ${conversation.taskData.priority}\nStatus: ${conversation.taskData.status}\nAssignee: ${conversation.taskData.assigneeName}\nDue Date: ${conversation.taskData.dueDate || 'No due date'}`
                }
            },
            {
                type: "actions",
                block_id: "edit_field_selection",
                elements: [
                    {
                        type: "button",
                        action_id: "edit_title",
                        text: {
                            type: "plain_text",
                            text: " Edit Title"
                        }
                    },
                    {
                        type: "button",
                        action_id: "edit_description",
                        text: {
                            type: "plain_text",
                            text: " Edit Description"
                        }
                    }
                ]
            },
            {
                type: "actions",
                block_id: "edit_field_selection_2",
                elements: [
                    {
                        type: "button",
                        action_id: "edit_priority",
                        text: {
                            type: "plain_text",
                            text: " Edit Priority"
                        }
                    },
                    {
                        type: "button",
                        action_id: "edit_status",
                        text: {
                            type: "plain_text",
                            text: " Edit Status"
                        }
                    }
                ]
            },
            {
                type: "actions",
                block_id: "edit_field_selection_3",
                elements: [
                    {
                        type: "button",
                        action_id: "edit_assignee",
                        text: {
                            type: "plain_text",
                            text: " Edit Assignee"
                        }
                    },
                    {
                        type: "button",
                        action_id: "edit_due_date",
                        text: {
                            type: "plain_text",
                            text: " Edit Due Date"
                        }
                    }
                ]
            },
            {
                type: "divider"
            },
            {
                type: "actions",
                block_id: "edit_menu_actions",
                elements: [
                    {
                        type: "button",
                        action_id: "confirm_natural_task",
                        text: {
                            type: "plain_text",
                            text: " Create Task"
                        },
                        style: "primary"
                    },
                    {
                        type: "button",
                        action_id: "cancel_task",
                        text: {
                            type: "plain_text",
                            text: " Cancel"
                        },
                        style: "danger"
                    }
                ]
            }
        ]
    };

    return message;
}

/**
 * Initiates natural language task creation from extracted data
 * 
 * This function starts a conversation when a user provides a natural
 * language description of a task. It pre-fills the conversation state
 * with AI-extracted data and presents a confirmation interface.
 * 
 * @param {Object} context - Context object containing user and workspace info
 * @param {string} context.userId - Database user ID
 * @param {string} context.userName - User's display name
 * @param {string} context.slackUserId - Slack user ID
 * @param {string} context.workspaceId - Workspace database ID
 * @param {string} context.tenantId - Tenant ID for multi-tenancy
 * @param {string} context.channelId - Slack channel ID
 * @param {string} context.responseUrl - Slack response URL for replies
 * @param {Object} context.extractedData - AI-extracted task information
 * @param {string} context.originalText - Original user message text
 * @returns {Object} Slack message payload with confirmation UI
 */
export async function startNaturalLanguageTaskCreation(context) {
    const { userId, userName, slackUserId, workspaceId, tenantId, channelId, responseUrl, extractedData, originalText } = context;
    
    // Initialize conversation state with consistent string conversion
    const workspaceIdStr = workspaceId.toString();
    const conversationId = `${workspaceIdStr}-${slackUserId}`;
    
    console.log("Starting natural language task creation:", {
        workspaceId: workspaceIdStr,
        slackUserId,
        conversationId,
        extractedData
    });
    
    // Pre-fill conversation state with extracted data
    conversationState.set(conversationId, {
        step: 'confirmation',
        taskData: {
            title: extractedData.title || 'New Task',
            description: extractedData.description || originalText,
            priority: extractedData.priority || 'Medium',
            status: extractedData.status || 'Backlog',
            assigneeId: userId, // Default to creator
            assigneeName: userName,
            dueDate: extractedData.dueDate || '',
            fromDate: extractedData.fromDate || new Date().toISOString().split('T')[0]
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
        createdAt: new Date(),
        isNaturalLanguage: true
    });

    console.log("▶️ Started natural language task creation conversation:", conversationId);

    // Send confirmation message with extracted data for user to review/edit
    const message = {
        text: "I've extracted the following task details from your message. Please review and confirm:",
        blocks: [
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: " *I've extracted these task details from your message:*"
                }
            },
            {
                type: "divider"
            },
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: `Task: ${extractedData.title || 'New Task'}\n${extractedData.description ? `Description: ${extractedData.description}\n` : ''}Priority: ${extractedData.priority || 'Medium'}\nStatus: ${extractedData.status || 'Backlog'}\nAssigned to: ${userName}\nDue Date: ${extractedData.dueDate || 'No due date'}`
                }
            },
            {
                type: "divider"
            },
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: "Would you like to:\n• Create this task as-is\n• Edit any field\n• Cancel"
                }
            },
            {
                type: "actions",
                block_id: "natural_language_confirmation",
                elements: [
                    {
                        type: "button",
                        action_id: "confirm_natural_task",
                        text: {
                            type: "plain_text",
                            text: " Create Task"
                        },
                        style: "primary"
                    },
                    {
                        type: "button",
                        action_id: "edit_natural_task",
                        text: {
                            type: "plain_text",
                            text: " Edit Task"
                        }
                    },
                    {
                        type: "button",
                        action_id: "cancel_task",
                        text: {
                            type: "plain_text",
                            text: " Cancel"
                        },
                        style: "danger"
                    }
                ]
            }
        ]
    };

    return message;
}

/**
 * Initiates the step-by-step task creation conversation
 * 
 * This function starts a guided conversation for creating a new task.
 * It initializes the conversation state and presents the first step
 * (title input) to the user.
 * 
 * @param {Object} context - Context object containing user and workspace info
 * @param {string} context.userId - Database user ID
 * @param {string} context.userName - User's display name
 * @param {string} context.slackUserId - Slack user ID
 * @param {string} context.workspaceId - Workspace database ID
 * @param {string} context.tenantId - Tenant ID for multi-tenancy
 * @param {string} context.channelId - Slack channel ID
 * @param {string} context.responseUrl - Slack response URL for replies
 * @returns {Object} Slack message payload with title input UI
 */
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

/**
 * Main handler for all conversation responses and interactions
 * 
 * This function is the central router for all conversation interactions.
 * It processes button clicks, form submissions, and navigation actions.
 * It maintains conversation state and routes to appropriate handlers.
 * 
 * @param {Object} payload - Slack interaction payload
 * @param {Object} payload.user - User object from Slack
 * @param {Array} payload.actions - Array of action objects from the interaction
 * @param {Object} payload.channel - Channel information
 * @param {Object} payload.state - Current state of form inputs
 * @returns {Object} Response message for Slack or null for async handling
 */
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

    // Handle back to edit menu
    if (action_id === 'back_to_edit_menu') {
        return await showEditMenu(conversation, conversationId);
    }

    // Handle save actions for editing
    if (action_id.startsWith('save_')) {
        const field = action_id.replace('save_', '');
        if (field === 'title' || field === 'description') {
            const value = state?.values?.[`edit_${field}`]?.[`${field}_input`]?.value;
            if (value && value.trim() !== '') {
                conversation.taskData[field] = value.trim();
                console.log(`✅ Updated ${field}:`, value);
            }
        }
        return await showEditMenu(conversation, conversationId);
    }

    // Handle priority setting
    if (action_id.startsWith('set_priority_')) {
        const priority = action_id.replace('set_priority_', '');
        const priorityMap = {
            'critical': 'Critical',
            'high': 'High',
            'medium': 'Medium',
            'low': 'Low'
        };
        if (priorityMap[priority]) {
            conversation.taskData.priority = priorityMap[priority];
            console.log(`✅ Updated priority:`, priorityMap[priority]);
        }
        return await showEditMenu(conversation, conversationId);
    }

    // Handle status setting
    if (action_id.startsWith('set_status_')) {
        const status = action_id.replace('set_status_', '');
        const statusMap = {
            'backlog': 'Backlog',
            'todo': 'To Do',
            'in_progress': 'In Progress',
            'done': 'Done'
        };
        if (statusMap[status]) {
            conversation.taskData.status = statusMap[status];
            console.log(`✅ Updated status:`, statusMap[status]);
        }
        return await showEditMenu(conversation, conversationId);
    }

    // Handle assignee setting
    if (action_id.startsWith('set_assignee_')) {
        const assigneeId = action_id.replace('set_assignee_', '');
        await connectDB();
        const assignee = await User.findById(assigneeId);
        
        if (assignee) {
            conversation.taskData.assigneeId = assignee._id;
            conversation.taskData.assigneeName = assignee.name;
            console.log(`✅ Updated assignee:`, assignee.name);
        }
        return await showEditMenu(conversation, conversationId);
    }

    // Handle due date saving
    if (action_id === 'save_due_date') {
        const selectedDate = state?.values?.edit_due_date?.due_date_input?.selected_date;
        if (selectedDate) {
            conversation.taskData.dueDate = selectedDate;
            console.log(`✅ Updated due date:`, selectedDate);
        }
        return await showEditMenu(conversation, conversationId);
    }

    // Handle due date clearing
    if (action_id === 'clear_due_date') {
        conversation.taskData.dueDate = '';
        console.log(`✅ Cleared due date`);
        return await showEditMenu(conversation, conversationId);
    }

    // Handle natural language task creation actions
    if (action_id === 'confirm_natural_task') {
        return await handleTaskConfirmation(conversation, action, conversationId);
    }

    if (action_id === 'edit_natural_task') {
        // Show edit menu with all fields
        return await showEditMenu(conversation, conversationId);
    }

    // Process based on current step
    switch (conversation.step) {
        case 'edit_menu':
            return await handleEditMenuSelection(conversation, action, conversationId);
        case 'editing_title':
        case 'editing_description':
            return await handleEditingField(conversation, action, conversationId, state);
        case 'editing_priority':
            return await handleEditingPriority(conversation, action, conversationId);
        case 'editing_status':
            return await handleEditingStatus(conversation, action, conversationId);
        case 'editing_assignee':
            return await handleEditingAssignee(conversation, action, conversationId);
        case 'editing_due_date':
            return await handleEditingDueDate(conversation, action, conversationId, state);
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
        case 'completed':
            return {
                text: "This task has already been created. Start a new task with `/create-task`.",
                response_type: "ephemeral"
            };
        default:
            return {
                text: "✗ Invalid conversation step. Please start over with `/create-task`.",
                response_type: "ephemeral"
            };
    }
}

// Handle edit menu selections
async function handleEditMenuSelection(conversation, action, conversationId) {
    const { action_id } = action;
    
    switch (action_id) {
        case 'edit_title':
            return await showEditFieldInput(conversation, 'title', conversationId);
        case 'edit_description':
            return await showEditFieldInput(conversation, 'description', conversationId);
        case 'edit_priority':
            return await showEditPriorityOptions(conversation, conversationId);
        case 'edit_status':
            return await showEditStatusOptions(conversation, conversationId);
        case 'edit_assignee':
            return await showEditAssigneeOptions(conversation, conversationId);
        case 'edit_due_date':
            return await showEditDueDateInput(conversation, conversationId);
        case 'confirm_natural_task':
            return await handleTaskConfirmation(conversation, action, conversationId);
        case 'cancel_task':
            conversationState.delete(conversationId);
            return {
                text: "✗ Task creation cancelled.",
                response_type: "ephemeral"
            };
        default:
            return {
                text: "✗ Invalid selection. Please try again.",
                response_type: "ephemeral"
            };
    }
}

// Show input field for editing text fields
async function showEditFieldInput(conversation, field, conversationId) {
    const fieldLabels = {
        title: 'Task Title',
        description: 'Task Description'
    };
    
    const placeholders = {
        title: 'e.g., Fix login page bug',
        description: 'e.g., Users can\'t login with Chrome browser'
    };

    const message = {
        text: `Edit ${fieldLabels[field]}:`,
        blocks: [
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: ` *Edit ${fieldLabels[field]}:*`
                }
            },
            {
                type: "input",
                block_id: `edit_${field}`,
                element: {
                    type: "plain_text_input",
                    action_id: `${field}_input`,
                    placeholder: {
                        type: "plain_text",
                        text: placeholders[field]
                    },
                    multiline: field === 'description',
                    initial_value: conversation.taskData[field] || ''
                },
                label: {
                    type: "plain_text",
                    text: fieldLabels[field]
                }
            },
            {
                type: "actions",
                block_id: `edit_${field}_actions`,
                elements: [
                    {
                        type: "button",
                        action_id: `save_${field}`,
                        text: {
                            type: "plain_text",
                            text: " Save"
                        },
                        style: "primary"
                    },
                    {
                        type: "button",
                        action_id: "back_to_edit_menu",
                        text: {
                            type: "plain_text",
                            text: "⬅ Back"
                        }
                    }
                ]
            }
        ]
    };

    conversation.step = `editing_${field}`;
    conversationState.set(conversationId, conversation);
    return message;
}

// Show priority options for editing
async function showEditPriorityOptions(conversation, conversationId) {
    const message = {
        text: "Edit Priority:",
        blocks: [
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: " *Edit Priority:*"
                }
            },
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: `*Current Priority:* ${conversation.taskData.priority}`
                }
            },
            {
                type: "actions",
                block_id: "edit_priority_actions",
                elements: [
                    {
                        type: "button",
                        action_id: "set_priority_critical",
                        text: {
                            type: "plain_text",
                            text: "Critical"
                        }
                    },
                    {
                        type: "button",
                        action_id: "set_priority_high",
                        text: {
                            type: "plain_text",
                            text: "High"
                        }
                    },
                    {
                        type: "button",
                        action_id: "set_priority_medium",
                        text: {
                            type: "plain_text",
                            text: "Medium"
                        }
                    },
                    {
                        type: "button",
                        action_id: "set_priority_low",
                        text: {
                            type: "plain_text",
                            text: "Low"
                        }
                    }
                ]
            },
            {
                type: "actions",
                block_id: "edit_priority_back",
                elements: [
                    {
                        type: "button",
                        action_id: "back_to_edit_menu",
                        text: {
                            type: "plain_text",
                            text: "⬅ Back to Edit Menu"
                        }
                    }
                ]
            }
        ]
    };

    conversation.step = 'editing_priority';
    conversationState.set(conversationId, conversation);
    return message;
}

// Show status options for editing
async function showEditStatusOptions(conversation, conversationId) {
    const message = {
        text: "Edit Status:",
        blocks: [
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: " *Edit Status:*"
                }
            },
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: `*Current Status:* ${conversation.taskData.status}`
                }
            },
            {
                type: "actions",
                block_id: "edit_status_actions",
                elements: [
                    {
                        type: "button",
                        action_id: "set_status_backlog",
                        text: {
                            type: "plain_text",
                            text: "Backlog"
                        }
                    },
                    {
                        type: "button",
                        action_id: "set_status_todo",
                        text: {
                            type: "plain_text",
                            text: "To Do"
                        }
                    },
                    {
                        type: "button",
                        action_id: "set_status_in_progress",
                        text: {
                            type: "plain_text",
                            text: "In Progress"
                        }
                    },
                    {
                        type: "button",
                        action_id: "set_status_done",
                        text: {
                            type: "plain_text",
                            text: "Done"
                        }
                    }
                ]
            },
            {
                type: "actions",
                block_id: "edit_status_back",
                elements: [
                    {
                        type: "button",
                        action_id: "back_to_edit_menu",
                        text: {
                            type: "plain_text",
                            text: "⬅ Back to Edit Menu"
                        }
                    }
                ]
            }
        ]
    };

    conversation.step = 'editing_status';
    conversationState.set(conversationId, conversation);
    return message;
}

// Show assignee options for editing
async function showEditAssigneeOptions(conversation, conversationId) {
    const users = await getWorkspaceUsers(conversation.context.workspaceId);
    const userButtons = users.slice(0, 5).map(user => ({
        type: "button",
        action_id: `set_assignee_${user._id}`,
        text: {
            type: "plain_text",
            text: `${user.name}`
        }
    }));

    const message = {
        text: "Edit Assignee:",
        blocks: [
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: " *Edit Assignee:*"
                }
            },
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: `*Current Assignee:* ${conversation.taskData.assigneeName}`
                }
            },
            {
                type: "actions",
                block_id: "edit_assignee_actions",
                elements: userButtons
            },
            {
                type: "actions",
                block_id: "edit_assignee_back",
                elements: [
                    {
                        type: "button",
                        action_id: "back_to_edit_menu",
                        text: {
                            type: "plain_text",
                            text: "⬅ Back to Edit Menu"
                        }
                    }
                ]
            }
        ]
    };

    conversation.step = 'editing_assignee';
    conversationState.set(conversationId, conversation);
    return message;
}

// Show due date input for editing
async function showEditDueDateInput(conversation, conversationId) {
    const message = {
        text: "Edit Due Date:",
        blocks: [
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: " *Edit Due Date:*"
                }
            },
            {
                type: "input",
                block_id: "edit_due_date",
                element: {
                    type: "datepicker",
                    action_id: "due_date_input",
                    placeholder: {
                        type: "plain_text",
                        text: "Select a date"
                    },
                    initial_date: conversation.taskData.dueDate || new Date().toISOString().split('T')[0]
                },
                label: {
                    type: "plain_text",
                    text: "Due Date"
                }
            },
            {
                type: "actions",
                block_id: "edit_due_date_actions",
                elements: [
                    {
                        type: "button",
                        action_id: "save_due_date",
                        text: {
                            type: "plain_text",
                            text: " Save"
                        },
                        style: "primary"
                    },
                    {
                        type: "button",
                        action_id: "clear_due_date",
                        text: {
                            type: "plain_text",
                            text: "🗑 Clear"
                        }
                    },
                    {
                        type: "button",
                        action_id: "back_to_edit_menu",
                        text: {
                            type: "plain_text",
                            text: "⬅ Back"
                        }
                    }
                ]
            }
        ]
    };

    conversation.step = 'editing_due_date';
    conversationState.set(conversationId, conversation);
    return message;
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
                        text: "*Task Description:*\nWhat are the details? (optional - type \"skip\" to continue)"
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
                    text: " *Assignee:*\nWho should work on this?"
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
                    text: `*Task:* ${conversation.taskData.title}\n${conversation.taskData.description ? `*Description:* ${conversation.taskData.description}\n` : ''} *Priority:* ${conversation.taskData.priority}\n *Status:* ${conversation.taskData.status}\n *Assigned to:* ${conversation.taskData.assigneeName}\n *Due Date:* ${conversation.taskData.dueDate || 'No due date'}`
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
    
    if (action_id === 'confirm_task' || action_id === 'confirm_natural_task') {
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
                // Mark conversation as completed but keep it for a short time to handle any delayed responses
                conversation.step = 'completed';
                conversation.completedAt = new Date();
                conversationState.set(conversationId, conversation);
                
                const isNaturalLanguage = conversation.isNaturalLanguage;
                const message = {
                    text: `Task #${result.task.taskId} created successfully!`,
                    blocks: [
                        {
                            type: "section",
                            text: {
                                type: "mrkdwn",
                                text: `${isNaturalLanguage ? '' : ''}Task Created Successfully!\nTask #${result.task.taskId}: ${result.task.title}\nAssigned to: ${conversation.taskData.assigneeName}\nPriority: ${conversation.taskData.priority} | Status: ${conversation.taskData.status}\nDue: ${conversation.taskData.dueDate || 'No due date'}\nView on dashboard: ${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/dashboard\n\n${isNaturalLanguage ? 'Created from your natural language message!' : '[Slack DM sent to ' + conversation.taskData.assigneeName + ']'}`
                            }
                        }
                    ]
                };

                return message;
            } else {
                return {
                    text: `Failed to create task: ${result.message}`,
                    response_type: "ephemeral"
                };
            }
        } catch (error) {
            console.error("❌ Task creation error:", error);
            return {
                text: "Failed to create task. Please try again.",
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
        const completedAge = conversation.completedAt ? now - conversation.completedAt : Infinity;
        
        // Remove old conversations (24 hours) or completed conversations (5 minutes)
        if (age > 24 * 60 * 60 * 1000 || completedAge > 5 * 60 * 1000) {
            conversationState.delete(id);
        }
    }
}

// Handler functions for editing steps
async function handleEditingField(conversation, action, conversationId, state) {
    const { action_id } = action;
    
    if (action_id.startsWith('save_')) {
        const field = action_id.replace('save_', '');
        const value = state?.values?.[`edit_${field}`]?.[`${field}_input`]?.value;
        if (value && value.trim() !== '') {
            conversation.taskData[field] = value.trim();
            console.log(`✅ Updated ${field}:`, value);
        }
        return await showEditMenu(conversation, conversationId);
    }
    
    if (action_id === 'back_to_edit_menu') {
        return await showEditMenu(conversation, conversationId);
    }
    
    return {
        text: "✗ Invalid action. Please try again.",
        response_type: "ephemeral"
    };
}

async function handleEditingPriority(conversation, action, conversationId) {
    const { action_id } = action;
    
    if (action_id.startsWith('set_priority_')) {
        const priority = action_id.replace('set_priority_', '');
        const priorityMap = {
            'critical': 'Critical',
            'high': 'High',
            'medium': 'Medium',
            'low': 'Low'
        };
        if (priorityMap[priority]) {
            conversation.taskData.priority = priorityMap[priority];
            console.log(`✅ Updated priority:`, priorityMap[priority]);
        }
        return await showEditMenu(conversation, conversationId);
    }
    
    if (action_id === 'back_to_edit_menu') {
        return await showEditMenu(conversation, conversationId);
    }
    
    return {
        text: "✗ Invalid action. Please try again.",
        response_type: "ephemeral"
    };
}

async function handleEditingStatus(conversation, action, conversationId) {
    const { action_id } = action;
    
    if (action_id.startsWith('set_status_')) {
        const status = action_id.replace('set_status_', '');
        const statusMap = {
            'backlog': 'Backlog',
            'todo': 'To Do',
            'in_progress': 'In Progress',
            'done': 'Done'
        };
        if (statusMap[status]) {
            conversation.taskData.status = statusMap[status];
            console.log(`✅ Updated status:`, statusMap[status]);
        }
        return await showEditMenu(conversation, conversationId);
    }
    
    if (action_id === 'back_to_edit_menu') {
        return await showEditMenu(conversation, conversationId);
    }
    
    return {
        text: "✗ Invalid action. Please try again.",
        response_type: "ephemeral"
    };
}

async function handleEditingAssignee(conversation, action, conversationId) {
    const { action_id } = action;
    
    if (action_id.startsWith('set_assignee_')) {
        const assigneeId = action_id.replace('set_assignee_', '');
        await connectDB();
        const assignee = await User.findById(assigneeId);
        
        if (assignee) {
            conversation.taskData.assigneeId = assignee._id;
            conversation.taskData.assigneeName = assignee.name;
            console.log(`✅ Updated assignee:`, assignee.name);
        }
        return await showEditMenu(conversation, conversationId);
    }
    
    if (action_id === 'back_to_edit_menu') {
        return await showEditMenu(conversation, conversationId);
    }
    
    return {
        text: "✗ Invalid action. Please try again.",
        response_type: "ephemeral"
    };
}

async function handleEditingDueDate(conversation, action, conversationId, state) {
    const { action_id } = action;
    
    // Handle date picker selection (this is the actual action_id from datepicker)
    if (action_id === 'due_date_input') {
        const selectedDate = state?.values?.edit_due_date?.due_date_input?.selected_date;
        if (selectedDate) {
            conversation.taskData.dueDate = selectedDate;
            console.log(`✅ Updated due date:`, selectedDate);
        }
        return await showEditMenu(conversation, conversationId);
    }
    
    // Handle explicit save button (if present)
    if (action_id === 'save_due_date') {
        const selectedDate = state?.values?.edit_due_date?.due_date_input?.selected_date;
        if (selectedDate) {
            conversation.taskData.dueDate = selectedDate;
            console.log(`✅ Updated due date:`, selectedDate);
        }
        return await showEditMenu(conversation, conversationId);
    }
    
    if (action_id === 'clear_due_date') {
        conversation.taskData.dueDate = '';
        console.log(`✅ Cleared due date`);
        return await showEditMenu(conversation, conversationId);
    }
    
    if (action_id === 'back_to_edit_menu') {
        return await showEditMenu(conversation, conversationId);
    }
    
    return {
        text: "✗ Invalid action. Please try again.",
        response_type: "ephemeral"
    };
}
