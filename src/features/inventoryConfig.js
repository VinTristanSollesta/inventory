import AppsIcon from "@mui/icons-material/Apps";
import AssessmentOutlinedIcon from "@mui/icons-material/AssessmentOutlined";
import CategoryOutlinedIcon from "@mui/icons-material/CategoryOutlined";
import GroupOutlinedIcon from "@mui/icons-material/GroupOutlined";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";
import StraightenOutlinedIcon from "@mui/icons-material/StraightenOutlined";

export const sections = {
  overview: { label: "Overview", icon: AppsIcon },
  products: { label: "Products", icon: Inventory2OutlinedIcon },
  assignments: { label: "Assignments", icon: AssignmentOutlinedIcon },
  logs: { label: "Activity log", icon: HistoryOutlinedIcon },
  categories: { label: "Categories", icon: CategoryOutlinedIcon },
  units: { label: "Units of measure", icon: StraightenOutlinedIcon },
  reports: { label: "Monthly Reports", icon: AssessmentOutlinedIcon },
  users: { label: "Users", icon: GroupOutlinedIcon },
};

export const resourceFields = {
  products: [
    { name: "date", label: "Date", type: "date", required: true },
    { name: "product_name", label: "Product name", required: true },
    { name: "category_id", label: "Category", type: "category", required: true },
    { name: "unit_id", label: "Unit of measure", type: "unit", required: true },
    {
      name: "inventory_status",
      label: "Inventory status",
      type: "select",
      options: ["in", "out"],
      required: true,
    },
    { name: "quantity", label: "Available quantity", type: "number", required: true },
    {
      name: "product_condition",
      label: "Product condition",
      type: "select",
      options: ["new", "good", "fair", "poor", "damaged"],
      required: true,
    },
    { name: "location", label: "Location" },
  ],
  categories: [{ name: "name", label: "Category name", required: true }],
  units: [{ name: "name", label: "Unit name", required: true }],
  users: [
    { name: "name", label: "Full name", required: true },
    { name: "email", label: "ADI email", required: true },
    {
      name: "role",
      label: "Role",
      type: "select",
      options: ["admin", "staff", "viewer"],
      required: true,
    },
  ],
};

export function createNewProduct() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return {
    date: `${date.getFullYear()}-${month}-${day}`,
    inventory_status: "in",
    quantity: 1,
    stock_status: "in_stock",
    product_condition: "good",
  };
}

export function formatStockStatus(value) {
  return value?.replaceAll("_", " ") || "—";
}
