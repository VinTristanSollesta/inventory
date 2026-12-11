import { useMemo, useState } from "react";
import RecordListPage from "../../components/RecordListPage.jsx";

const columns = [
  "date",
  "product_name",
  "category_name",
  "unit_name",
  "inventory_status",
  "quantity",
  "stock_status",
  "product_condition",
  "location",
];

export default function ProductsPage({
  rows,
  query,
  onQueryChange,
  canEdit,
  onAdd,
  onEdit,
  onDelete,
}) {
  const [sort, setSort] = useState({ key: "date", direction: "desc" });
  const sortedRows = useMemo(
    () =>
      [...rows].sort((left, right) => {
        const comparison =
          sort.key === "quantity"
            ? Number(left.quantity) - Number(right.quantity)
            : String(left[sort.key] ?? "").localeCompare(
                String(right[sort.key] ?? ""),
                undefined,
                { numeric: true, sensitivity: "base" },
              );
        return sort.direction === "asc" ? comparison : -comparison;
      }),
    [rows, sort],
  );
  const handleSort = (key) => {
    setSort((current) => ({
      key,
      direction:
        current.key === key && current.direction === "asc" ? "desc" : "asc",
    }));
  };

  return (
    <RecordListPage
      title="Products"
      description="Manage your office products."
      section="products"
      rows={sortedRows}
      columns={columns}
      query={query}
      onQueryChange={onQueryChange}
      addLabel="product"
      canAdd={canEdit}
      canEdit={canEdit}
      onAdd={onAdd}
      onEdit={onEdit}
      onDelete={onDelete}
      sortable
      sort={sort}
      onSort={handleSort}
    />
  );
}
