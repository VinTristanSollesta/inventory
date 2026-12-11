import RecordListPage from "../../components/RecordListPage.jsx";

export default function CategoriesPage({
  rows,
  query,
  onQueryChange,
  onAdd,
  onEdit,
  onDelete,
}) {
  return (
    <RecordListPage
      title="Categories"
      description="Manage categories used to organize products."
      section="categories"
      rows={rows}
      columns={["name"]}
      query={query}
      onQueryChange={onQueryChange}
      addLabel="category"
      canAdd
      canEdit
      onAdd={onAdd}
      onEdit={onEdit}
      onDelete={onDelete}
    />
  );
}
