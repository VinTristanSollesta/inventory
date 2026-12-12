import {
  Box,
  Button,
  Chip,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  Typography,
} from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlineOutlined";
import { sections, formatStockStatus } from "../features/inventoryConfig.js";

const columnLabels = {
  date: "Date",
  product_name: "Product name",
  category_name: "Category",
  inventory_status: "Inventory status",
  stock_status: "Stock status",
  product_condition: "Product condition",
  name: "Name",
  email: "Email",
  location: "Location",
  quantity: "Available",
  assigned_quantity: "Assigned",
  total_quantity: "Total",
  role: "Role",
  unit_name: "Unit",
};

export default function RecordTable({
  rows,
  columns,
  section,
  canEdit = false,
  onEdit,
  onDelete,
  sortable = false,
  sort,
  onSort,
}) {
  return (
    <TableContainer>
      <Table size="small">
        <TableHead>
          <TableRow>
            {columns.map((column) => {
              const label =
                column === "name" && section === "categories"
                  ? "Category"
                  : column === "name" && section === "units"
                    ? "Unit"
                    : columnLabels[column] || column;
              return (
                <TableCell key={column}>
                  {sortable ? (
                    <TableSortLabel
                      active={sort?.key === column}
                      direction={sort?.key === column ? sort.direction : "asc"}
                      onClick={() => onSort(column)}
                    >
                      {label}
                    </TableSortLabel>
                  ) : (
                    label
                  )}
                </TableCell>
              );
            })}
            {canEdit && <TableCell align="right">Actions</TableCell>}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id} hover>
              {columns.map((column) => (
                <TableCell key={column}>
                  {column === "inventory_status" ? (
                    <Chip
                      size="small"
                      className={`status-chip ${row.inventory_status}`}
                      label={row.inventory_status}
                    />
                  ) : column === "stock_status" ? (
                    <Chip
                      size="small"
                      className={`status-chip ${row.stock_status}`}
                      label={formatStockStatus(row.stock_status)}
                    />
                  ) : column === "quantity" &&
                    row.stock_status !== undefined ? (
                    <span
                      className={
                        row.stock_status !== "in_stock" ? "low-quantity" : ""
                      }
                    >
                      {row.quantity}
                    </span>
                  ) : (
                    (row[column] ?? "—")
                  )}
                </TableCell>
              ))}
              {canEdit && (
                <TableCell align="right">
                  <Button size="small" onClick={() => onEdit(row)}>
                    Edit
                  </Button>
                  <IconButton
                    size="small"
                    color="error"
                    aria-label="Delete record"
                    onClick={() => onDelete(row)}
                  >
                    <DeleteOutlineIcon fontSize="small" />
                  </IconButton>
                </TableCell>
              )}
            </TableRow>
          ))}
          {!rows.length && (
            <TableRow>
              <TableCell colSpan={columns.length + (canEdit ? 1 : 0)}>
                <Box className="empty-state">
                  <Typography variant="body2" color="text.secondary">
                    No {sections[section].label.toLowerCase()} found.
                  </Typography>
                </Box>
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
