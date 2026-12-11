import {
  Alert,
  Box,
  CircularProgress,
  Divider,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { GoogleLogin } from "@react-oauth/google";
import BrandMark from "./BrandMark.jsx";

export default function LoginScreen({
  onLogin,
  busy,
  error,
  googleClientId,
}) {
  return (
    <Box className="login-shell">
      <Paper elevation={0} className="login-card">
        <BrandMark size={52} />
        <Typography variant="h4" fontWeight={750} letterSpacing="-0.04em" mt={3}>
          Sign in
        </Typography>
        <Typography color="text.secondary" mt={0.75}>
          MITS Office Inventory
        </Typography>
        <Divider sx={{ my: 3.5 }} />
        {error && (
          <Alert severity="error" sx={{ mb: 2.5 }}>
            {error}
          </Alert>
        )}
        {!googleClientId ? (
          <Alert severity="warning" sx={{ textAlign: "left" }}>
            Google sign-in is not configured. Set{" "}
            <code>VITE_GOOGLE_CLIENT_ID</code> in <code>.env</code>, then
            restart the Vite server.
          </Alert>
        ) : busy ? (
          <Stack alignItems="center" py={1}>
            <CircularProgress size={26} />
          </Stack>
        ) : (
          <Box className="google-login">
            <GoogleLogin
              onSuccess={(credentialResponse) =>
                onLogin(credentialResponse.credential)
              }
              onError={() => onLogin(null)}
              text="signin_with"
              shape="rectangular"
              theme="outline"
              width="360"
              useOneTap={false}
            />
          </Box>
        )}
        <Typography variant="body2" color="text.secondary" mt={2.5}>
          Staff and administrators — use your <strong>@adi.edu.ph</strong>{" "}
          account.
        </Typography>
      </Paper>
      <Typography variant="caption" color="text.secondary" mt={3}>
        Ateneo de Iloilo · Information Technology Office
      </Typography>
    </Box>
  );
}
