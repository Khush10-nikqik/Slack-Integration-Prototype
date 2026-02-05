import { useEffect, useState } from "react";
import { useRouter } from "next/router";

export default function CreateWorkspace() {
  const router = useRouter();

  const [tenantId, setTenantId] = useState(""); // will be auto-filled
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const storedTenantId = window.sessionStorage.getItem("tenantId");
    if (storedTenantId) {
      setTenantId(storedTenantId);
    }
  }, []);

  async function createWorkspace() {
    if (!tenantId || !name) {
      alert("TenantId and workspace name required");
      return;
    }

    setLoading(true);

    const res = await fetch("/api/workspaces/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tenantId,
        name,
        description
      })
    });

    const data = await res.json();
    setLoading(false);

    if (data.success) {
      // Persist workspaceId for later (user and task creation)
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem("workspaceId", data.workspace.id);
      }

      alert("Workspace created successfully");
      setName("");
      setDescription("");

      // Move to user creation step
      router.push("/users/create");
    } else {
      alert(data.message || "Failed to create workspace");
    }
  }

  return (
    <div style={{ padding: 40 }}>
      <h2>Create Workspace</h2>
      <input
        placeholder="Workspace name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        style={{ padding: 8, width: 300 }}
      />
      <br /><br />

      <textarea
        placeholder="Description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        style={{ padding: 8, width: 300 }}
      />
      <br /><br />

      <button onClick={createWorkspace} disabled={loading}>
        {loading ? "Creating..." : "Create Workspace"}
      </button>
    </div>
  );
}
