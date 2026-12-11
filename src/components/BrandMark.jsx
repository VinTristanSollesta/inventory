import { Avatar } from "@mui/material";

export default function BrandMark({ size = 42 }) {
  return (
    <Avatar
      variant="rounded"
      sx={{
        width: size,
        height: size,
        bgcolor: "primary.main",
        borderRadius: 2.5,
        fontWeight: 800,
        letterSpacing: "-0.06em",
      }}
    >
      IT
    </Avatar>
  );
}
