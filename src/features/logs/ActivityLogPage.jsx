import {
  Box,
  Chip,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";

function formatDate(value) {
  return value ? new Date(value.replace(" ", "T")).toLocaleString() : "—";
}

export default function ActivityLogPage({ rows }) {
  return (
    <>
      <Box className="page-heading">
        <Box>
          <Typography variant="h4" fontWeight={750} letterSpacing="-0.04em">
            Activity log
          </Typography>
          <Typography color="text.secondary" mt={0.75}>
            Assignment and return history for inventory backtracking.
          </Typography>
        </Box>
      </Box>
      <Paper className="panel" elevation={0}>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Date</TableCell>
                <TableCell>Action</TableCell>
                <TableCell>Product</TableCell>
                <TableCell>Quantity</TableCell>
                <TableCell>Location</TableCell>
                <TableCell>By</TableCell>
                <TableCell>Notes</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id} hover>
                  <TableCell>{formatDate(row.created_at)}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      className={`status-chip ${row.action === "assigned" ? "in" : "low_stock"}`}
                      label={row.action}
                    />
                  </TableCell>
                  <TableCell>{row.product_name}</TableCell>
                  <TableCell>{row.quantity}</TableCell>
                  <TableCell>{row.location}</TableCell>
                  <TableCell>{row.actor_name}</TableCell>
                  <TableCell>{row.notes || "—"}</TableCell>
                </TableRow>
              ))}
              {!rows.length && (
                <TableRow>
                  <TableCell colSpan={7}>
                    <Box className="empty-state">
                      <Typography variant="body2" color="text.secondary">
                        No assignment activity has been recorded.
                      </Typography>
                    </Box>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </>
  );
}
