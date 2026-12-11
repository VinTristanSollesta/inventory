import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
} from "@mui/material";
import { resourceFields } from "../features/inventoryConfig.js";

export default function InventoryDialog({
  open,
  section,
  initialValue,
  onClose,
  onSave,
  busy,
  categories = [],
  units = [],
}) {
  const fields = resourceFields[section] || [];
  const recordType =
    section === "products"
      ? "product"
      : section === "categories"
        ? "category"
        : section === "units"
          ? "unit of measure"
        : "user";
  const [values, setValues] = useState(initialValue || {});
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    try {
      await onSave(values);
      onClose();
    } catch (saveError) {
      setError(saveError.message);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <Box component="form" onSubmit={submit}>
        <DialogTitle fontWeight={700}>
          {initialValue?.id ? "Edit" : "Add"}{" "}
          {recordType}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            {error && <Alert severity="error">{error}</Alert>}
            {fields.map((field) => {
              const referenceList =
                field.type === "category"
                  ? categories
                  : field.type === "unit"
                    ? units
                    : null;
              const options = referenceList
                ? referenceList.map((item) => ({
                    value: item.id,
                    label: item.name,
                  }))
                : (field.options || []).map((option) => ({
                    value: option,
                    label: option,
                  }));
              const isReference = referenceList !== null;
              return (
                <TextField
                  key={field.name}
                  label={field.label}
                  required={field.required}
                  type={
                    field.type === "number"
                      ? "number"
                      : field.type === "date"
                        ? "date"
                        : "text"
                  }
                  select={field.type === "select" || isReference}
                  value={values[field.name] ?? ""}
                  onChange={(event) =>
                    setValues((current) => ({
                      ...current,
                      [field.name]: event.target.value,
                    }))
                  }
                  inputProps={field.type === "number" ? { min: 0 } : undefined}
                  helperText={
                    isReference && !referenceList.length
                      ? `An administrator must add a ${field.label.toLowerCase()} first.`
                      : undefined
                  }
                  disabled={isReference && !referenceList.length}
                  fullWidth
                  size="small"
                >
                  {isReference && (
                    <MenuItem value="" disabled>
                      Select {field.label.toLowerCase()}
                    </MenuItem>
                  )}
                  {options.map((option) => (
                    <MenuItem key={option.value} value={option.value}>
                      {option.label}
                    </MenuItem>
                  ))}
                </TextField>
              );
            })}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose} color="inherit">
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
