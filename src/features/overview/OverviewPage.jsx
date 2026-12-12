import {
  Alert,
  Box,
  Button,
  Chip,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import AppsIcon from "@mui/icons-material/Apps";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import RecordTable from "../../components/RecordTable.jsx";
import StatCard from "../../components/StatCard.jsx";
import { formatStockStatus } from "../inventoryConfig.js";

export default function OverviewPage({ user, products, onNavigate }) {
  const outOfStock = products.filter((product) => product.quantity === 0);
  const lowStock = products.filter(
    (product) => product.quantity > 0 && product.quantity < 5,
  );
  const attentionProducts = [...outOfStock, ...lowStock];

  return (
    <>
      {attentionProducts.length > 0 && (
        <Alert
          severity={outOfStock.length > 0 ? "error" : "warning"}
          action={
            <Button color="inherit" size="small" onClick={() => onNavigate("products")}>
              View products
            </Button>
          }
          sx={{ mb: 2.5 }}
        >
          {outOfStock.length > 0 &&
            `${outOfStock.length} out of stock. `}
          {lowStock.length > 0 &&
            `${lowStock.length} low stock (1–4 remaining).`}
        </Alert>
      )}
      <Box className="page-heading">
        <Box>
          <Typography variant="h4" fontWeight={750} letterSpacing="-0.04em">
            Good day, {user.name?.split(" ")[0]}
          </Typography>
          <Typography color="text.secondary" mt={0.75}>
            Here’s what’s happening with your IT inventory.
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<Inventory2OutlinedIcon />}
          onClick={() => onNavigate("products")}
        >
          View inventory
        </Button>
      </Box>
      <Box className="stat-grid">
        <StatCard
          title="Total products"
          value={products.length}
          detail="Tracked inventory items"
          icon={Inventory2OutlinedIcon}
        />
        <StatCard
          title="Total quantity"
          value={products.reduce(
            (total, product) => total + product.total_quantity,
            0,
          )}
          detail="Available and assigned units"
          icon={AppsIcon}
          tone="green"
        />
        <StatCard
          title="Inventory in"
          value={
            products.filter((product) => product.inventory_status === "in")
              .length
          }
          detail="Products checked in"
          icon={Inventory2OutlinedIcon}
          tone="purple"
        />
        <StatCard
          title="Needs attention"
          value={attentionProducts.length}
          detail="Low or out of stock"
          icon={Inventory2OutlinedIcon}
          tone="orange"
        />
      </Box>
      <Box className="overview-grid">
        <Paper className="panel" elevation={0}>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            mb={2.5}
          >
            <Box>
              <Typography variant="h6" fontWeight={700}>
                Recent products
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Latest entries in your inventory
              </Typography>
            </Box>
            <Button onClick={() => onNavigate("products")}>View all</Button>
          </Stack>
          <RecordTable
            rows={products.slice(0, 5)}
            columns={["date", "product_name", "inventory_status"]}
            section="products"
          />
        </Paper>
        <Paper className="panel low-stock-panel" elevation={0}>
          <Typography variant="h6" fontWeight={700}>
            Stock watch
          </Typography>
          <Typography variant="body2" color="text.secondary" mb={2.5}>
            Products that need attention
          </Typography>
          {attentionProducts.length ? (
            attentionProducts.slice(0, 5).map((item) => (
              <Stack
                key={item.id}
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                py={1.3}
                className="stock-row"
              >
                <Box>
                  <Typography variant="body2" fontWeight={650}>
                    {item.product_name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {item.quantity} {item.unit_name} ·{" "}
                    {formatStockStatus(item.stock_status)}
                  </Typography>
                </Box>
                <Chip
                  size="small"
                  color={item.stock_status === "out_of_stock" ? "error" : "warning"}
                  label={formatStockStatus(item.stock_status)}
                />
              </Stack>
            ))
          ) : (
            <Box className="empty-state">
              <Inventory2OutlinedIcon color="disabled" />
              <Typography variant="body2" color="text.secondary" mt={1}>
                No products need stock attention.
              </Typography>
            </Box>
          )}
        </Paper>
      </Box>
    </>
  );
}
