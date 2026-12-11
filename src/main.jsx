import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { GoogleOAuthProvider } from '@react-oauth/google'
import { createTheme, CssBaseline, ThemeProvider } from '@mui/material'
import './index.css'
import App from './App.jsx'

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#175cd3' },
    background: { default: '#f6f8fb', paper: '#ffffff' },
    text: { primary: '#172b4d', secondary: '#68778d' },
    divider: '#e8edf3',
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: 'Inter, "Segoe UI", Arial, sans-serif',
    button: { textTransform: 'none', fontWeight: 650 },
  },
  components: {
    MuiButton: { styleOverrides: { root: { borderRadius: 8 } } },
    MuiPaper: { styleOverrides: { root: { border: '1px solid #e8edf3' } } },
    MuiTableCell: {
      styleOverrides: {
        head: { color: '#68778d', fontWeight: 650, whiteSpace: 'nowrap' },
        root: { borderColor: '#edf0f4' },
      },
    },
  },
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {googleClientId ? (
        <GoogleOAuthProvider clientId={googleClientId}>
          <App />
        </GoogleOAuthProvider>
      ) : (
        <App />
      )}
    </ThemeProvider>
  </StrictMode>,
)
