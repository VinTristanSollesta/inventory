import RecordListPage from "../../components/RecordListPage.jsx";

export default function UnitsPage({
  rows,
  query,
  onQueryChange,
  onAdd,
  onEdit,
  onDelete,
}) {
  return (
    <RecordListPage
      title="Units of measure"
      description="Manage the units available when recording product quantities."
      section="units"
      rows={rows}
      columns={["name"]}
      query={query}
      onQueryChange={onQueryChange}
      addLabel="unit"
      canAdd
      canEdit
      onAdd={onAdd}
      onEdit={onEdit}
      onDelete={onDelete}
    />
  );
}
