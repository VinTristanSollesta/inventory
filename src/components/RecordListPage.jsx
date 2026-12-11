import { Box, Button, Paper, TextField, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import RecordTable from "./RecordTable.jsx";

export default function RecordListPage({
  title,
  description,
  section,
  rows,
  columns,
  query,
  onQueryChange,
  addLabel,
  canAdd,
  canEdit,
  onAdd,
  onEdit,
  onDelete,
  sortable,
  sort,
  onSort,
}) {
  return (
    <>
      <Box className="page-heading">
        <Box>
          <Typography variant="h4" fontWeight={750} letterSpacing="-0.04em">
            {title}
          </Typography>
          <Typography color="text.secondary" mt={0.75}>
            {description}
          </Typography>
        </Box>
        {canAdd && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={onAdd}>
            Add {addLabel}
          </Button>
        )}
      </Box>
      <Paper className="panel" elevation={0}>
        <TextField
          className="search-field"
          placeholder={`Search ${title.toLowerCase()}…`}
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          InputProps={{
            startAdornment: (
              <SearchIcon
                fontSize="small"
                sx={{ mr: 1, color: "text.secondary" }}
              />
            ),
          }}
          size="small"
        />
        <RecordTable
          rows={rows}
          columns={columns}
          section={section}
          canEdit={canEdit}
          onEdit={onEdit}
          onDelete={onDelete}
          sortable={sortable}
          sort={sort}
          onSort={onSort}
        />
      </Paper>
    </>
  );
}
