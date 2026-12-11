import RecordListPage from "../../components/RecordListPage.jsx";

const columns = [
  "date",
  "product_name",
  "category_name",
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
  return (
    <RecordListPage
      title="Products"
      description="Manage your office products."
      section="products"
      rows={rows}
      columns={columns}
      query={query}
      onQueryChange={onQueryChange}
      addLabel="product"
      canAdd={canEdit}
      canEdit={canEdit}
      onAdd={onAdd}
      onEdit={onEdit}
      onDelete={onDelete}
    />
  );
}
