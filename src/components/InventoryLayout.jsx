import { useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Breadcrumbs,
  Button,
  Chip,
  Divider,
  IconButton,
  Link,
  Stack,
  Toolbar,
  Typography,
} from "@mui/material";
import LogoutIcon from "@mui/icons-material/Logout";
import MenuIcon from "@mui/icons-material/Menu";
import BrandMark from "./BrandMark.jsx";
import { sections } from "../features/inventoryConfig.js";

export default function InventoryLayout({
  user,
  section,
  onNavigate,
  onLogout,
  error,
  onDismissError,
  children,
}) {
  const [mobileNav, setMobileNav] = useState(false);
  const allowedSections = Object.keys(sections).filter(
    (key) =>
      !["users", "categories", "units"].includes(key) ||
      user.role === "admin",
  );

  const navigate = (nextSection) => {
    onNavigate(nextSection);
    setMobileNav(false);
  };

  return (
    <Box className="app-shell">
      <Box className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <Stack
          direction="row"
          spacing={1.5}
          alignItems="center"
          px={2.5}
          py={2.75}
        >
          <BrandMark />
          <Box>
            <Typography fontWeight={750} lineHeight={1.2}>
              IT Inventory
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Ateneo de Iloilo
            </Typography>
          </Box>
        </Stack>
        <Typography className="nav-caption">WORKSPACE</Typography>
        <Stack spacing={0.5} px={1.5}>
          {allowedSections.map((key) => {
            const Icon = sections[key].icon;
            return (
              <Button
                key={key}
                className={`nav-item ${section === key ? "nav-active" : ""}`}
                startIcon={<Icon fontSize="small" />}
                onClick={() => navigate(key)}
                fullWidth
              >
                {sections[key].label}
              </Button>
            );
          })}
        </Stack>
        <Box className="sidebar-bottom">
          <Divider sx={{ mb: 2 }} />
          <Stack direction="row" spacing={1.25} alignItems="center">
            <Avatar
              src={user.picture}
              alt={user.name}
              sx={{ width: 36, height: 36 }}
            >
              {user.name?.[0]}
            </Avatar>
            <Box minWidth={0} flex={1}>
              <Typography
                variant="body2"
                fontWeight={650}
                noWrap
                title={user.name}
              >
                {user.name}
              </Typography>
              <Typography
                className="account-email"
                variant="caption"
                color="text.secondary"
                noWrap
                title={user.email}
              >
                {user.email}
              </Typography>
              <Chip className="account-role" size="small" label={user.role} />
            </Box>
            <IconButton aria-label="Sign out" onClick={onLogout} size="small">
              <LogoutIcon fontSize="small" />
            </IconButton>
          </Stack>
        </Box>
      </Box>
      {mobileNav && (
        <Box className="nav-backdrop" onClick={() => setMobileNav(false)} />
      )}
      <Box component="main" className="main-content">
        <Toolbar className="topbar" disableGutters>
          <IconButton
            className="mobile-menu"
            onClick={() => setMobileNav(true)}
            aria-label="Open menu"
          >
            <MenuIcon />
          </IconButton>
          <Breadcrumbs
            aria-label="Breadcrumb"
            separator="/"
            sx={{ fontSize: "0.875rem" }}
          >
            <Link
              component="button"
              color="text.secondary"
              underline="hover"
              onClick={() => navigate("overview")}
              sx={{ font: "inherit", textTransform: "none" }}
            >
              MITS Office
            </Link>
            <Typography variant="body2" color="text.primary" fontWeight={650}>
              {sections[section].label}
            </Typography>
          </Breadcrumbs>
          <Box flex={1} />
          <Avatar
            src={user.picture}
            alt={user.name}
            sx={{ width: 34, height: 34 }}
          >
            {user.name?.[0]}
          </Avatar>
        </Toolbar>
        <Box className="page-content">
          {error && (
            <Alert severity="error" onClose={onDismissError} sx={{ mb: 2.5 }}>
              {error}
            </Alert>
          )}
          {children}
        </Box>
      </Box>
    </Box>
  );
}
