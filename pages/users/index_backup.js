import { useEffect, useState } from "react";

export default function UsersList() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const tenantId = sessionStorage.getItem("tenantId");
    const workspaceId = sessionStorage.getItem("workspaceId");

    if (!tenantId || !workspaceId) {
      alert("Tenant or workspace missing");
      return;
    }

    fetch("/api/users/list", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tenantId, workspaceId })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) setUsers(data.users);
        else alert(data.message);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p>Loading users...</p>;

  return (
    <div style={{ padding: 40 }}>
      <h2>Users</h2>

      {users.length === 0 ? (
        <p>No users found</p>
      ) : (
        <div>
          {users.map(user => (
            <div key={user.id} style={{ 
              border: '1px solid #ddd', 
              borderRadius: '8px', 
              padding: '16px', 
              marginBottom: '12px',
              backgroundColor: '#f9f9f9'
            }}>
              <div>
                <b>{user.name}</b> — {user.email}
                {user.slackUserId && (
                  <span style={{ color: '#666', fontSize: '14px', marginLeft: '10px' }}>
                    Slack ID: {user.slackUserId}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
