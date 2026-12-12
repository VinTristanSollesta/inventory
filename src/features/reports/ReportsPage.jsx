import { useMemo, useState } from "react";
import {
  Box,
  Button,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import GridOnOutlinedIcon from "@mui/icons-material/GridOnOutlined";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import OutputOutlinedIcon from "@mui/icons-material/OutputOutlined";
import RecordTable from "../../components/RecordTable.jsx";
import StatCard from "../../components/StatCard.jsx";
import { exportCsv, exportExcel } from "./exportMonthlyReport.js";

function currentMonthValue() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

const columns = [
  "date",
  "product_name",
  "category_name",
  "unit_name",
  "inventory_status",
  "quantity",
  "assigned_quantity",
  "total_quantity",
  "stock_status",
  "product_condition",
  "location",
];

export default function ReportsPage({ products }) {
  const [month, setMonth] = useState(currentMonthValue);
  const monthlyProducts = useMemo(
    () =>
      products
        .filter((product) => product.date?.slice(0, 7) === month)
        .sort((left, right) => left.date.localeCompare(right.date)),
    [month, products],
  );
  const totalQuantity = monthlyProducts.reduce(
    (total, product) => total + product.total_quantity,
    0,
  );
  const outboundCount = monthlyProducts.filter(
    (product) => product.inventory_status === "out",
  ).length;

  return (
    <>
      <Box className="page-heading">
        <Box>
          <Typography variant="h4" fontWeight={750} letterSpacing="-0.04em">
            Monthly reports
          </Typography>
          <Typography color="text.secondary" mt={0.75}>
            Review and export product inventory for a selected month.
          </Typography>
        </Box>
        <Stack
          className="report-controls"
          direction="row"
          spacing={1.25}
          alignItems="center"
        >
          <TextField
            label="Report month"
            type="month"
            value={month}
            onChange={(event) => {
              if (event.target.value) setMonth(event.target.value);
            }}
            size="small"
            InputLabelProps={{ shrink: true }}
          />
          <Button
            variant="outlined"
            startIcon={<FileDownloadOutlinedIcon />}
            onClick={() => exportCsv(monthlyProducts, month)}
          >
            CSV
          </Button>
          <Button
            variant="contained"
            startIcon={<GridOnOutlinedIcon />}
            onClick={() => exportExcel(monthlyProducts, month)}
          >
            Excel
          </Button>
        </Stack>
      </Box>
      <Box className="stat-grid report-stat-grid">
        <StatCard
          title="Products"
          value={monthlyProducts.length}
          detail="Product records in this month"
          icon={Inventory2OutlinedIcon}
        />
        <StatCard
          title="Total quantity"
          value={totalQuantity}
          detail="Available and assigned units"
          icon={GridOnOutlinedIcon}
          tone="green"
        />
        <StatCard
          title="Inventory out"
          value={outboundCount}
          detail="Records marked as out"
          icon={OutputOutlinedIcon}
          tone="orange"
        />
      </Box>
      <Paper className="panel" elevation={0}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          mb={2}
        >
          <Box>
            <Typography variant="h6" fontWeight={700}>
              Monthly product details
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {month} · {monthlyProducts.length} records
            </Typography>
          </Box>
        </Stack>
        <RecordTable
          rows={monthlyProducts}
          columns={columns}
          section="products"
        />
      </Paper>
    </>
  );
}
