import { Avatar, Box, Paper, Stack, Typography } from "@mui/material";

export default function StatCard({
  title,
  value,
  detail,
  icon: Icon,
  tone = "blue",
}) {
  return (
    <Paper className="stat-card" elevation={0}>
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="flex-start"
      >
        <Box>
          <Typography variant="body2" color="text.secondary">
            {title}
          </Typography>
          <Typography variant="h4" fontWeight={750} mt={1}>
            {value}
          </Typography>
        </Box>
        <Avatar className={`stat-icon ${tone}`} variant="rounded">
          <Icon fontSize="small" />
        </Avatar>
      </Stack>
      <Typography
        variant="caption"
        color="text.secondary"
        display="block"
        mt={2}
      >
        {detail}
      </Typography>
    </Paper>
  );
}
