import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { Container, Typography, Alert, Button, Box } from "@mui/material";
import { ArrowBack } from "@mui/icons-material";

export default function Profile() {
  const router = useRouter();
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;

    const urlParams = new URLSearchParams(window.location.search);
    const success = urlParams.get("success");
    const error = urlParams.get("error");

    if (success === "slack_connected") {
      setMessage("✅ Slack connected successfully!");
    } else if (error) {
      switch (error) {
        case "slack_access_denied":
          setMessage("❌ Slack access denied. Please try again.");
          break;
        case "oauth_failed":
          setMessage("❌ OAuth failed. Please check your app configuration.");
          break;
        case "invalid_oauth":
          setMessage("❌ Invalid OAuth parameters.");
          break;
        case "user_not_found":
          setMessage("❌ User not found.");
          break;
        case "oauth_error":
          setMessage("❌ OAuth error occurred.");
          break;
        default:
          setMessage(`❌ Error: ${error}`);
      }
    }

    // Clean URL after showing message
    if (success || error) {
      setTimeout(() => {
        router.push("/users");
      }, 3000);
    }
  }, [router]);

  return (
    <Container maxWidth="sm">
      <Box sx={{ mt: 8, textAlign: "center" }}>
        <Button
          startIcon={<ArrowBack />}
          onClick={() => router.push("/users")}
          sx={{ mb: 4 }}
        >
          Back to Users
        </Button>

        <Typography variant="h4" gutterBottom>
          Profile
        </Typography>

        {message && (
          <Alert 
            severity={message.includes("✅") ? "success" : "error"}
            sx={{ mb: 4 }}
          >
            {message}
          </Alert>
        )}

        {!message && (
          <Box>
            <Typography variant="body1" color="text.secondary">
              Redirecting to users management...
            </Typography>
            <Button
              variant="contained"
              onClick={() => router.push("/users")}
              sx={{ mt: 2 }}
            >
              Go to Users
            </Button>
          </Box>
        )}
      </Box>
    </Container>
  );
}
