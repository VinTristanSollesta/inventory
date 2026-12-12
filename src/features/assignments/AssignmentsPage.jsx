import { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";

const emptyForm = {
  product_id: "",
  quantity: "",
  location: "",
  notes: "",
};

function formatDate(value) {
  return value ? new Date(value.replace(" ", "T")).toLocaleString() : "—";
}

export default function AssignmentsPage({
  rows,
  products,
  canEdit,
  onCreate,
  onReturn,
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const [returning, setReturning] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [returnQuantity, setReturnQuantity] = useState("");
  const [returnNotes, setReturnNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const availableProducts = useMemo(
    () => products.filter((product) => Number(product.quantity) > 0),
    [products],
  );
  const selectedProduct = products.find(
    (product) => String(product.id) === String(form.product_id),
  );
  const totalAssigned = rows.reduce(
    (total, row) => total + Number(row.quantity),
    0,
  );

  const submitCreate = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await onCreate({
        product_id: Number(form.product_id),
        quantity: Number(form.quantity),
        location: form.location.trim(),
        notes: form.notes.trim(),
      });
      setCreateOpen(false);
      setForm(emptyForm);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  };

  const submitReturn = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await onReturn(returning.id, {
        quantity: Number(returnQuantity),
        notes: returnNotes.trim(),
      });
      setReturning(null);
      setReturnQuantity("");
      setReturnNotes("");
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  };

  const closeCreate = () => {
    if (busy) return;
    setCreateOpen(false);
    setError("");
  };

  const closeReturn = () => {
    if (busy) return;
    setReturning(null);
    setError("");
  };

  return (
    <>
      <Box className="page-heading">
        <Box>
          <Typography variant="h4" fontWeight={750} letterSpacing="-0.04em">
            Assignments
          </Typography>
          <Typography color="text.secondary" mt={0.75}>
            {totalAssigned} units currently assigned across {rows.length} active
            assignments.
          </Typography>
        </Box>
        {canEdit && (
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => {
              setError("");
              setCreateOpen(true);
            }}
          >
            Assign products
          </Button>
        )}
      </Box>
      <Paper className="panel" elevation={0}>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Product</TableCell>
                <TableCell>Assigned to</TableCell>
                <TableCell>Quantity</TableCell>
                <TableCell>Assigned by</TableCell>
                <TableCell>Date</TableCell>
                <TableCell>Notes</TableCell>
                {canEdit && <TableCell align="right">Actions</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id} hover>
                  <TableCell>{row.product_name}</TableCell>
                  <TableCell>{row.location}</TableCell>
                  <TableCell>{row.quantity}</TableCell>
                  <TableCell>{row.assigned_by}</TableCell>
                  <TableCell>{formatDate(row.created_at)}</TableCell>
                  <TableCell>{row.notes || "—"}</TableCell>
                  {canEdit && (
                    <TableCell align="right">
                      <Button
                        size="small"
                        onClick={() => {
                          setError("");
                          setReturning(row);
                          setReturnQuantity(String(row.quantity));
                          setReturnNotes("");
                        }}
                      >
                        Return
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
              {!rows.length && (
                <TableRow>
                  <TableCell colSpan={canEdit ? 7 : 6}>
                    <Box className="empty-state">
                      <Typography variant="body2" color="text.secondary">
                        No active product assignments.
                      </Typography>
                    </Box>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog open={createOpen} onClose={closeCreate} fullWidth maxWidth="sm">
        <Box component="form" onSubmit={submitCreate}>
          <DialogTitle fontWeight={700}>Assign products</DialogTitle>
          <DialogContent>
            <Stack spacing={2} mt={1}>
              {error && <Alert severity="error">{error}</Alert>}
              <TextField
                select
                required
                label="Product"
                value={form.product_id}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    product_id: event.target.value,
                    quantity: "",
                  }))
                }
                helperText={
                  availableProducts.length
                    ? "Only products with available stock are listed."
                    : "Add products with available stock before assigning."
                }
                disabled={!availableProducts.length}
                fullWidth
                size="small"
              >
                {availableProducts.map((product) => (
                  <MenuItem key={product.id} value={product.id}>
                    {product.product_name} — {product.quantity} available
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                required
                type="number"
                label="Quantity to assign"
                value={form.quantity}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    quantity: event.target.value,
                  }))
                }
                inputProps={{
                  min: 1,
                  max: selectedProduct?.quantity,
                  step: 1,
                }}
                helperText={
                  selectedProduct
                    ? `${selectedProduct.quantity} available`
                    : undefined
                }
                fullWidth
                size="small"
              />
              <TextField
                required
                label="Office or destination"
                value={form.location}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    location: event.target.value,
                  }))
                }
                inputProps={{ maxLength: 160 }}
                fullWidth
                size="small"
              />
              <TextField
                label="Notes"
                value={form.notes}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    notes: event.target.value,
                  }))
                }
                inputProps={{ maxLength: 1000 }}
                multiline
                minRows={2}
                fullWidth
                size="small"
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button onClick={closeCreate} color="inherit">
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={busy || !availableProducts.length}
            >
              {busy ? "Assigning…" : "Assign"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog
        open={Boolean(returning)}
        onClose={closeReturn}
        fullWidth
        maxWidth="sm"
      >
        <Box component="form" onSubmit={submitReturn}>
          <DialogTitle fontWeight={700}>Return assigned stock</DialogTitle>
          <DialogContent>
            <Stack spacing={2} mt={1}>
              {error && <Alert severity="error">{error}</Alert>}
              <Typography color="text.secondary">
                {returning?.product_name} at {returning?.location} (
                {returning?.quantity} assigned)
              </Typography>
              <TextField
                required
                type="number"
                label="Quantity to return"
                value={returnQuantity}
                onChange={(event) => setReturnQuantity(event.target.value)}
                inputProps={{
                  min: 1,
                  max: returning?.quantity,
                  step: 1,
                }}
                fullWidth
                size="small"
              />
              <TextField
                label="Notes"
                value={returnNotes}
                onChange={(event) => setReturnNotes(event.target.value)}
                inputProps={{ maxLength: 1000 }}
                multiline
                minRows={2}
                fullWidth
                size="small"
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button onClick={closeReturn} color="inherit">
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={busy}>
              {busy ? "Returning…" : "Return"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </>
  );
}
