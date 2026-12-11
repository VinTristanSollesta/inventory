import RecordListPage from "../../components/RecordListPage.jsx";

export default function UsersPage({
  rows,
  query,
  onQueryChange,
  onAdd,
  onEdit,
  onDelete,
}) {
  return (
    <RecordListPage
      title="Users"
      description="Manage approved inventory users."
      section="users"
      rows={rows}
      columns={["name", "email", "role"]}
      query={query}
      onQueryChange={onQueryChange}
      addLabel="user"
      canAdd
      canEdit
      onAdd={onAdd}
      onEdit={onEdit}
      onDelete={onDelete}
    />
  );
}
