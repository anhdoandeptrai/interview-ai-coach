# CAS Common UI — Production Agent Guide

This file is the integration contract for agents working inside a product that
consumes `@cas/common-ui`. Copy it into the product source tree as
`src/AGENTS.md` so it applies to product code:

```bash
cp node_modules/@cas/common-ui/AGENTS.md src/AGENTS.md
```

The product owns routes, data fetching, permissions, business rules, form
schemas, translations, and API mutations. CAS Common UI owns shared visual
composition, accessibility behavior, theme tokens, overlay layering, and
reusable component state contracts.

## Package boundary

Use only public package entrypoints in production code:

```tsx
import {
  AdminTemplate,
  AsciiReveal,
  AsciiSkeleton,
  BaseLayout,
  CommonProvider,
  DataTable,
  DialogCAS,
  FileUpload,
  ImageGallery,
  ImageViewer,
  Tree,
  TreeTable,
} from "@cas/common-ui";
import {
  Autocomplete,
  Button,
  Dialog,
  Input,
  Select,
} from "@cas/common-ui/shadcn";
import { SqlEditor } from "@cas/common-ui/sql-editor";
import "@cas/common-ui/styles.css";
```

Never import from `@cas/common-ui/src`, `dist` internals, the playground, or a
registry URL. Do not create a second product wrapper around a component that
already exists in common-ui. Before adding a new component, inspect the public
exports and the catalog docs first.

## Installation and upgrade

Install the published package from the configured private npm registry. The
consumer needs a GitLab token with package-read permission; never commit the
token:

```ini
@cas:registry=http://auth.chuyenviet.vn:7777/api/v4/projects/<COMMON_UI_PROJECT_ID>/packages/npm/
//auth.chuyenviet.vn:7777/api/v4/projects/<COMMON_UI_PROJECT_ID>/packages/npm/:_authToken=${NPM_TOKEN}
```

```bash
npm install @cas/common-ui
cp node_modules/@cas/common-ui/AGENTS.md src/AGENTS.md
```

React, ReactDOM, and Recharts are peer dependencies. Products using
`ChartContainer` should import chart components from the product's `recharts`
dependency so both use one Recharts runtime. After upgrading the package, copy
the new `AGENTS.md`, check the changelog/API guide for contract changes, and
run the product's typecheck and focused UI tests before adopting a new API.
Do not install or import the package's internal Radix, Tiptap, dropzone, or
Sonner implementation directly; those dependencies are owned by common-ui.

## Application composition

Mount one `CommonProvider` and one `AdminTemplate` for the application shell.
Each routed product page owns one content-only `BaseLayout`:

```tsx
<CommonProvider config={config}>
  <AdminTemplate
    navigation={navigation}
    activePath={location.pathname}
    onNavigate={navigate}
    showPageHeader={false}
    renderContent={() => <AppRoutes />}
  />
</CommonProvider>
```

```tsx
<BaseLayout fillHeight>
  <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
    <DataTable columns={columns} data={rows} fillHeight />
  </div>
</BaseLayout>
```

Do not nest `AdminTemplate` or use `BaseLayout` as another application shell.
When `fillHeight` is enabled, preserve the `min-h-0`/`flex-1` chain and give
the component that owns scrolling an explicit constrained region.
When `BaseLayout` is inside `AdminTemplate` and the active route matches
`navigation`, it renders the breadcrumb automatically from the menu category,
parent items, and active item. Ordinary pages should omit
`BaseLayout.breadcrumb` and use this menu-derived trail. Breadcrumb levels use
the shared `ChevronRight` separator, and the active item uses the primary text
color. Pass a `ReactNode` to `BaseLayout.breadcrumb` only to override the
generated trail; pass `null` to hide it. No breadcrumb is generated outside
`AdminTemplate` or when the active route does not match `navigation`.
`AdminTemplate.headerContent` is a separate optional `ReactNode` slot after the
sidebar controls in the app bar. It stays empty when omitted, and the active
navigation label is not rendered there automatically.

For an ERP module selector beside that content, pass a controlled
`moduleSwitcher` config and set `showModuleSwitcher`. Each item has `value`, a
translated `label`, and optional React `icon` and `description`. Keep the active
module and route changes in the product. The selector is hidden by default and
does not render without a non-empty item list. It appears as an input group with
a translated module label before the Select (`Phân Hệ:` in Vietnamese and
`Module:` in English). Set `width` to a CSS width value to customize its fixed
width; it defaults to `28rem` and is capped by the available width.

```tsx
<AdminTemplate
  headerContent={<span>Acme ERP</span>}
  showModuleSwitcher
  moduleSwitcher={{
    value: activeModule,
    onValueChange: (nextModule) => {
      setActiveModule(nextModule);
      navigateToModule(nextModule);
    },
    width: "32rem",
    items: [
      {
        value: "inventory",
        label: t("modules.inventory"),
        icon: <WarehouseIcon />,
        description: t("modules.inventoryDescription"),
      },
      { value: "sales", label: t("modules.sales"), icon: <SalesIcon /> },
    ],
  }}
  navigation={navigation}
  activePath={location.pathname}
  onNavigate={navigate}
  renderContent={() => <AppRoutes />}
/>
```

`BaseLayout.grid` uses `columns` as its initial left/right ratio and renders a
draggable desktop splitter by default. The splitter supports pointer and
keyboard resizing and keeps each pane between 15% and 85%; on narrow screens,
the panes stack and the splitter is hidden. Set `resizable: false` for a fixed
ratio, and pass a localized `splitterLabel` when the accessible label needs an
override.

### AdminTemplate branding and user avatar

`AdminTemplate.brandLogo` is rendered inside the shared sidebar brand area.
The default logo wrapper is `32px × 32px` and clips overflow, while the brand
button has the standard large sidebar-menu height. Products can customize these
surfaces through the public class hooks without targeting internal selectors:

```tsx
<AdminTemplate
  brandLogo={
    <img
      src="/ic_cas.png"
      alt="CAS logo"
      className="prod:size-full prod:object-contain"
    />
  }
  brandLogoWrapperClassName="prod:size-16 prod:rounded-xl prod:bg-white"
  brandButtonClassName="prod:h-auto prod:min-h-20 prod:overflow-visible"
/>
```

`brandLogoWrapperClassName` styles the logo wrapper (size, background, radius
and overflow). `brandButtonClassName` styles the outer brand button and is
needed when the logo is taller than the default wrapper. The larger branding
layout applies while the sidebar is expanded; the icon-only collapsed sidebar
intentionally remains compact.
Pass `onClickBrand` when the product needs to handle clicks on the brand button,
such as navigating to a dashboard; when omitted, clicking the brand has no
product action.
The built-in Theme Settings action in the user menu is enabled by default. Set
`showThemeSettingsMenuItem={false}` when the product integrates theme settings
into its own general settings page.

Each `LayoutNavCategoryInput` creates an independent collapsible sidebar group.
Groups are expanded by default, and a group containing the active route expands
automatically. Its translated title is displayed in uppercase with the regular
sidebar foreground color; child items are indented within the group. In the
icon-only sidebar, the category icon opens a popup with that group's menu items.
Pass `iconTitleCategory` as an optional `ReactNode` to use a rendered icon from
any React icon library, such as `<LayoutGrid />` from Lucide or
`<HugeiconsIcon icon={Key01Icon} />`. Individual menu item `icon` values remain
Hugeicons data objects.

`AdminTemplate` supports controlled shell preferences for product-owned
hydration and persistence. Pass both `preferences` and
`onPreferencesChange`; the value contains the complete `LayoutPreferences`
object, and the callback fires for user changes but not when the prop hydrates.
In controlled mode, the product owns Zustand/localStorage and server sync; the
template does not write its legacy localStorage key. Omitting `preferences`
preserves internal localStorage behavior, with the key scoped by the
`CommonProvider` `projectId` and `userId` when available. Pass a stable
authenticated `userId` in `CommonProvider.config` so preferences do not cross
user sessions; it is used for local scoping and is not sent to the preferences
API. In controlled mode, the product must apply the same project/user scope to
its own local cache. The callback contains the shell section; merge it into the
full preference document before queuing a server `PUT`. Theme tokens remain
available through `useTheme()` and are not part of `LayoutPreferences`.

```tsx
<AdminTemplate
  preferences={layoutPreferences}
  onPreferencesChange={(next) => {
    setLayoutPreferences(next);
    updatePreferenceGroup("shellLayout", next);
  }}
  navigation={navigation}
  renderContent={() => <AppRoutes />}
/>
```

`AdminTemplate.userAvatar` is optional. When supplied, it replaces the
generated initials in the user footer and account popover; when omitted, the
existing initials fallback remains unchanged. The avatar is product-owned and
should fill the shared wrapper with an accessible `alt` value:

```tsx
<AdminTemplate
  userName="Nguyễn Trần Phúc"
  userEmail="admin@example.com"
  userAvatar={
    <img
      src="/avatar.jpg"
      alt="Nguyễn Trần Phúc"
      className="prod:size-full prod:object-cover"
    />
  }
  userAvatarWrapperClassName="prod:rounded-full prod:bg-transparent"
/>
```

The default user avatar wrapper is `32px × 32px`; use the wrapper class hook
for radius and surface changes while preserving the account button's compact
touch target and overflow behavior.

`DataTable` with the default `tableLayout="auto"` preserves a minimum width
based on the leaf columns and scrolls horizontally when the viewport is too
narrow. This keeps header labels readable instead of wrapping one character
per line. Use column `size`/`minSize` for a domain-specific readable width, or
`tableLayout="fixed"` when every width must be deterministic.

Import the shared stylesheet once, before product styles:

```tsx
import "@cas/common-ui/styles.css";
import "./index.css";
```

If the product also compiles Tailwind, isolate its utilities with the product
prefix and do not import a second unscoped Preflight.

### Adaptive content density

Set `CommonProvider.config.theme.tokens.density` to `"adaptive"` for compact
fine-pointer desktops and comfortable mobile/touch layouts. The existing
`"comfortable"` and `"compact"` settings remain supported. Without an explicit or
saved density, screens up to 1440 CSS pixels wide default to `"adaptive"` and
larger screens to `"comfortable"`. Physical inches cannot be detected reliably.
Theme Settings exposes Adaptive and Comfortable; opening it converts a saved
Compact choice to Adaptive. Other saved user choices take priority. Shared CSS
owns density tokens and native media/container queries; do not duplicate these
rules on product pages or use zoom/scaling. Override `--density-*` variables in
product CSS after the shared stylesheet when needed. `BaseLayout` supplies the
content query container, and shared portals carry scoped density tokens.
Existing component size variants and explicit class/style overrides still apply.
Default form compositions, menu/tree rows, calendars, overlay spacing and shared
AG Grid themes consume the same density scope. Avoid fixed `h-9`/`h-10` classes
or inline control heights when the shared control should follow density.
Explicit grid row/header dimensions, document fonts, media and diagram geometry
remain product-owned.
See `docs/adaptive-density.md` in the package source for token and behavior details.

### DataTable page-size changes

Changing page size resets local and server-side DataTable pagination to the first
page. `onPageSizeChange(nextSize)` fires first, then `onPageChange` fires only if
the page changed, with `0` by default or `1` when `startPageZero={false}`. For
controlled pagination, update `pageSize` and `page` from these callbacks. Do not
add a temporary ref or microtask guard to suppress page changes after a size
change; DataTable normalizes the page before emitting callbacks.

### Theme defaults: built-in presets and imported JSON

Configure an application default through `CommonProvider.config.theme`. Use the
public preset registry and import the shared stylesheet once:

```tsx
import { CommonProvider, coordinatedThemePresets } from "@cas/common-ui";
import "@cas/common-ui/styles.css";

<CommonProvider config={{ theme: {
  mode: "dark",
  tokens: coordinatedThemePresets["colorhunt-erp-yellow"],
} }}>
  <App />
</CommonProvider>;
```

The original single-color choices remain available through `themePresets`:
`shadcn-mira-sky`, `emerald`, `mist`, `orange`, and `red`. Coordinated presets
include both light/dark token maps and `colorComposition: "coordinated"` for the
shared shell, tables, fields, and overlays. Preserve these fields rather than
copying only a preview's current colors or importing playground CSS.

For a customer-specific default, import the exported theme JSON through the
public `themeConfigFromJSON` helper. It accepts a JSON object or JSON text and
returns the **theme section**, not the entire provider config:

```tsx
import { CommonProvider, themeConfigFromJSON } from "@cas/common-ui";
import customerTheme from "./themes/customer.theme.json";
import "@cas/common-ui/styles.css";

const defaultTheme = themeConfigFromJSON(customerTheme);

<CommonProvider config={{
  projectId: "customer-erp",
  userId: authenticatedUserId,
  theme: defaultTheme,
}}>
  <App />
</CommonProvider>;
```

Use the exported schema-version-1 document with its `id`, `name`, `category`,
`mode`, and `tokens`. The helper retains the exact theme name and registers a
preset through `theme.presets`, so it appears as a selectable card in
**Mẫu giao diện**. Do not pass only `customerTheme.tokens` when the imported
theme must remain available for reselection. Keep IDs stable and unique; the
same ID updates the existing custom card. `category` is `"simple"` or
`"multicolor"`. Missing metadata falls back to `"imported-theme"`,
`"Imported theme"`, and `"simple"`; provide metadata to preserve the intended
name and avoid collisions. For several imported themes, combine their
`presets` arrays into `config.theme.presets` and choose one default mode/tokens.

For a user-initiated runtime import, use the existing `useTheme()` store inside
a component under `CommonProvider`:

```tsx
const theme = useTheme();

function importTheme(jsonText: string) {
  const imported = themeConfigFromJSON(jsonText);
  imported.presets?.forEach((preset) => theme.registerPreset(preset));
  if (imported.tokens) theme.applyPreset(imported.tokens);
  if (imported.mode) theme.setMode(imported.mode);
}
```

Import `useTheme` from `@cas/common-ui` alongside `themeConfigFromJSON`. Handle
invalid JSON with the product's localized error UI. Registering a preset keeps
its card available after switching themes; applying tokens alone does not
register a card. Do not mutate the built-in preset registries.

Provider theme config supplies initial defaults. Saved user selections take
precedence; use store actions for runtime changes rather than treating config
as a controlled value. Theme selections and custom presets use project/user
scoped persistence; supply stable `projectId`/`userId`. With
`persistence: { enabled: false }`, runtime imports last for the provider session;
configured presets are supplied again on initialization.

## Product ownership rules

- Keep route resolution, permissions, API clients, query invalidation and
  domain state in the product.
- Keep labels, menu groups, descriptions, errors and action text as locale
  keys. Use `useLocale()` or the product i18n adapter for translated text.
- Use Hugeicons data through the package adapter; do not pass icon names such
  as `"pi pi-key"` or import icon source from a component registry.
- Keep server state in the product query layer and keep common-ui callbacks
  focused on normalized UI events.
- Prefer controlled values when a component participates in URL state, form
  state, permissions, persistence, or an API mutation.
- Use `defaultValue`/uncontrolled state only for isolated local interactions.
- Use `ImageGallery`/`ImageViewer` for image collections and advanced viewing;
  do not import `yet-another-react-lightbox` directly from product code.

## Choosing components

Use the smallest existing shared control that matches the interaction:

| Need                              | Use                                   |
| --------------------------------- | ------------------------------------- |
| Single option, search optional    | `Select` from `@cas/common-ui/shadcn` (`searchable`) |
| Input-first autocomplete          | `Autocomplete` or `Combobox`          |
| Multiple flat options             | `MultiSelect`                         |
| Hierarchical selection            | `TreeSelect`                          |
| Hierarchy without a popup         | `Tree`                                |
| Nested rows                       | `TreeTable`                           |
| Generic tabular data              | `DataTable`                           |
| Raised status chip in a table cell | `Badge appearance="raised"` from `@cas/common-ui/shadcn` |
| AG Grid list with select-all keys | `DataGrid`                            |
| Date with optional start/end time | `DatePicker`                          |
| Date interval                     | `DateRangePicker`                     |
| Month and year only                | `MonthYearPicker`                     |
| Upload and validation             | `FileUpload`                          |
| Image collection and viewer       | `ImageGallery` / `ImageViewer`        |
| Shared modal composition          | `Dialog` + `DialogCAS`                |
| Large dialog, page in a dialog    | `DialogContainer`                     |
| Async notification                | `useToast()` / Sonner                 |

Do not flatten tree data into `MultiSelect`, create a custom dropdown for
`Select`, or build a parallel toast/dialog service when a shared contract fits.

### Catalog component to public import mapping

The catalog names are product-facing names; the exported symbol can be a
different primitive name. Use this mapping instead of inventing wrappers:

| Catalog component          | Public import and composition                                                         |
| -------------------------- | ------------------------------------------------------------------------------------- |
| Accordion                  | `Accordion`, `AccordionItem`, `AccordionTrigger`, `AccordionContent` from `@cas/common-ui/shadcn` |
| AutoComplete               | `Autocomplete` from `@cas/common-ui/shadcn`                                           |
| Calendar                   | `Calendar` from `@cas/common-ui/shadcn`                                               |
| CascadeSelect              | `CascadeSelect` from `@cas/common-ui`                                                 |
| Checkbox                   | `Checkbox` from `@cas/common-ui/shadcn`                                               |
| Badge / Tag                | `Badge` from `@cas/common-ui/shadcn` (`appearance="raised"` for PinUI-style chips)       |
| Chips                      | `Chips` from `@cas/common-ui`                                                         |
| ColorPicker                | `ColorPicker` from `@cas/common-ui`                                                   |
| DatePicker                 | `DatePicker` from `@cas/common-ui/shadcn`                                             |
| Month and Year Picker      | `MonthYearPicker` from `@cas/common-ui/shadcn`                                        |
| FileUpload                 | `FileUpload` from `@cas/common-ui`                                                    |
| ImageGallery / ImageViewer | `ImageGallery`, `ImageViewer` from `@cas/common-ui`                                   |
| Charts                     | `ChartContainer`, `ChartTooltip`, `ChartTooltipContent`, `ChartLegend`, and `ChartLegendContent` from `@cas/common-ui/shadcn`; import series from the product's `recharts` peer to share its runtime and use the active theme's `--chart-1`…`--chart-5` tokens |
| Dropdown Menu               | `DropdownMenu` and related primitives from `@cas/common-ui/shadcn`                 |
| Editor                     | `Editor` from `@cas/common-ui`                                                        |
| FloatLabel                 | Composition of `Label` + `Input`/`Select`; there is no `FloatLabel` export            |
| InputGroup                 | `InputGroup` and related primitives from `@cas/common-ui/shadcn`                      |
| InputMask                  | `InputMask` from `@cas/common-ui`                                                     |
| InputNumber                | `InputNumber` from `@cas/common-ui`                                                   |
| InputOtp                   | `InputOTP` from `@cas/common-ui/shadcn`                                               |
| InputText                  | `Input` from `@cas/common-ui/shadcn`                                                  |
| InputTextarea              | `Textarea` from `@cas/common-ui/shadcn`                                               |
| MultiSelect                | `MultiSelect` from `@cas/common-ui/shadcn`                                            |
| Password                   | `Input type="password"` from `@cas/common-ui/shadcn`                                  |
| Select                     | `Select` with `options`/`placeholder`, or compound `SelectTrigger`, `SelectContent`, `SelectItem` from `@cas/common-ui/shadcn` |
| Switch                     | `Switch` from `@cas/common-ui/shadcn`                                               |
| DataTable                  | `DataTable` from `@cas/common-ui`                                                     |
| DialogContainer            | `DialogContainer`, `DialogAction` from `@cas/common-ui` (dock-full content, optional bottom bar) |
| DataView                   | `DataView` from `@cas/common-ui` (fixed card grid; product renders each card with `renderItem`, sets `columnsPerRow`, and can use DataTable-style pagination and `fillHeight`) |
| Tree                       | `Tree` from `@cas/common-ui`                                                          |
| TreeSelect                 | `TreeSelect` from `@cas/common-ui`                                                    |
| TreeTable                  | `TreeTable` from `@cas/common-ui`                                                     |
| Dialog                     | `Dialog` from `@cas/common-ui/shadcn` + `DialogCAS` from `@cas/common-ui`             |
| Popover                    | `Popover` and related primitives from `@cas/common-ui/shadcn`                         |
| Sheet                      | `Sheet` and related primitives from `@cas/common-ui/shadcn`                           |
| Tooltip                    | `TooltipProvider`, `Tooltip`, and related primitives from `@cas/common-ui/shadcn`     |

The catalog contains 52 entries: 4 Foundation, 24 Form, 8 Data, 7 Overlay,
4 Navigation, 2 Action and 3 Feedback entries. Form entries include `Switch`,
`FileUpload` and `Select`; Data entries include `Charts`. `Field`,
`FieldLabel`,
`FieldDescription`, `FieldError`, `FieldGroup`, `FormField`, `DateRangePicker`,
`TimePicker`, `AddressPicker`, and the other exported
shadcn primitives are shared foundations or compositions; use their dedicated
docs and do not add duplicate sidebar pages in a product unless there is an
independent product use case.

`DropdownMenu` supports a configured `trigger` + `items` form alongside its
compound primitive form. Build entries from the current record and permissions
so labels, icons, callbacks, disabled state and values stay product-owned.
`DropdownMenuAction` remains the public type name; its discriminated union
supports action (`type` omitted or `"item"`), `separator`, `label`, `group`,
recursive `submenu`, `checkbox` and `radio-group` entries. Action labels and
icons accept `ReactNode`. Checkbox and radio selections keep the menu open;
ordinary actions close it unless their `onSelect` prevents the default. Root
props such as `open`, `defaultOpen` and `onOpenChange` work in both forms.

Separators are always explicit: add `{ type: "separator" }` at the position
where the product wants a group break. The component never inserts one based
on action variants. Use the compound primitives when direct access to
`DropdownMenuCheckboxItem`, `DropdownMenuRadioGroup`, nested trigger/content
props, or other Radix composition is needed.

```tsx
import { DropdownMenu, type DropdownMenuAction } from "@cas/common-ui/shadcn";

const actions: DropdownMenuAction[] = [];
if (onEdit) {
  actions.push({
    label: t("common.edit"),
    icon: <PencilLine />,
    onSelect: () => onEdit(record, actionsTriggerRef.current),
  });
}
if (onDelete) {
  // Place the separator immediately before the destructive action group.
  if (actions.length > 0) actions.push({ type: "separator" });
  actions.push({
    label: t("common.delete"),
    icon: <Trash2 />,
    variant: "destructive",
    onSelect: () => onDelete(record),
  });
}

<DropdownMenu
  trigger={
    <Button ref={actionsTriggerRef} variant="ghost" size="icon">
      …
    </Button>
  }
  align="end"
  contentClassName="w-48"
  items={actions}
/>
```

Configured entries also cover nested export menus, checkbox groups with
descriptions, and single-choice radio groups:

```tsx
const settings: DropdownMenuAction[] = [
  {
    type: "submenu",
    label: "Export PDF",
    items: [
      { label: "Current page", onSelect: exportCurrentPage },
      { label: "All pages", onSelect: exportAllPages },
    ],
  },
  {
    type: "group",
    label: "Roles",
    items: [
      {
        type: "checkbox",
        label: "Viewer",
        description: "Can view dashboards",
        checked: roles.viewer,
        onCheckedChange: (checked) => setRole("viewer", checked === true),
      },
    ],
  },
  {
    type: "radio-group",
    value: exportFormat,
    onValueChange: setExportFormat,
    items: [
      { value: "pdf", label: "PDF" },
      { value: "excel", label: "Excel" },
    ],
  },
];
```

Other supported root exports are shared infrastructure rather than catalog
entries: `CommonProvider` and service hooks, `AdminTemplate`, `BaseLayout`,
`AppSidebar`, `SiteHeader`, `SiteFooter`, `ThemeSettingsDrawer`,
`NavigationProgress`, `SidebarDialogLayout`, `FormField`/`FieldIcon`, and the
error page components. The shadcn entrypoint additionally
exports foundations such as `DateRangePicker`, `TimePicker`, `AddressPicker`,
`Field`, `Tabs`, `Popover`, `Drawer`, and `Sonner/Toaster`. They are public and
supported; use the API guide before composing them, but do not add a
product-specific replacement just because they do not appear as a sidebar
item.

For the complete exported surface, inspect the package declarations through
the public entrypoints:

```tsx
import type {
  DataTableProps,
  DataTableCellRange,
  DataTablePivotState,
  DataTableDetailConfig,
  DataTableDataSource,
  FileUploadProps,
} from "@cas/common-ui";
import type {
  AutocompleteProps,
  DatePickerProps,
  MonthYearPickerProps,
  SelectProps,
  SelectSearchMode,
} from "@cas/common-ui/shadcn";
import type {
  ImageGalleryImage,
  ImageGalleryProps,
  ImageViewerProps,
} from "@cas/common-ui";
```

Do not infer a prop from the catalog label. The published `.d.ts` contract and
the component page are authoritative.

### Status badges in DataTable

Render status and category labels with `Badge` from `@cas/common-ui/shadcn`
in the column's `cell` renderer. Set `appearance="raised"` for the compact
PinUI chip. The shared stylesheet supplies its thin 1.5px bottom edge and
soft shadow. Use `variant="secondary"` for a neutral chip or
`variant="destructive"` for an error or blocked state. Keep the text localized
and choose the variant from the product's status value. Use a `Button` or link
when the cell needs an action. The default `appearance="flat"` works for
ordinary labels.

```tsx
import type { DataTableColumnDef } from "@cas/common-ui";
import { Badge } from "@cas/common-ui/shadcn";

const statusColumn: DataTableColumnDef<{ status: "active" | "blocked" }> = {
  accessorKey: "status",
  header: t("records.status"),
  cell: ({ row: { original: { status } } }) => (
    <Badge
      appearance="raised"
      variant={status === "blocked" ? "destructive" : "secondary"}
    >
      {t(`records.status.${status}`)}
    </Badge>
  ),
};
```

### Common input contracts

- `Input` from `@cas/common-ui/shadcn` automatically renders the shared
  show/hide button when `type="password"`. Keep the normal native-compatible
  usage with `register` or `Controller`; do not add a second product-owned eye
  button or visibility state. Pass `showPasswordToggle={false}` only when a
  specific password field must not offer visibility toggling. The shared CSS
  hides Edge's native reveal control, and the shared button disables its press
  movement so it stays vertically centered.
- `Autocomplete` and `ComboboxPopup` support `searchMode="local"` and
  `searchMode="remote"`. Local mode filters the current options in memory;
  remote mode debounces `onSearch(query, context)` and the product replaces
  `options`. `Autocomplete` additionally exposes `hasMore`, `loadingMore` and
  `onLoadMore` for the shared scroll-end trigger and loading affordance; the
  default loading label is the translated `common.loadingMoreOptions` key and
  uses the shared `shimmer` text utility; pass `loadingMoreText` to override it.
  String overrides are translation keys with themselves as fallback.
  product still owns API calls, cursors/pages, option merging and stale
  response reconciliation.
- `Select` accepts an `options` array of `{ value, label, disabled?,
  searchText?, textValue? }` and a top-level `placeholder`; this generates the
  trigger and option list without compound children. Omitting `options` keeps
  the existing `SelectTrigger`/`SelectContent` composition API unchanged.
  Search is opt-in through `searchable` and defaults to `searchMode="local"`;
  local mode filters option labels or `SelectItem` text while keeping groups
  intact. Set `searchText` when custom content needs extra search terms.
  Remote mode debounces `onSearch(query, context)` and aborts stale requests;
  the product owns the request and replaces the `options` array (or compound
  `SelectItem` children). Pass `searchLoading`, `searchError`, `onRetrySearch`,
  and `emptyMessage` for the matching states.
- `MultiSelect` follows the same local/remote search contract and keeps the
  selected option map in product state so selected chips remain readable when
  search results change.
- `CascadeSelect` supports nested options, `searchable`, `clearable`/
  `allowClear`, `expandTrigger`, controlled `value` or selected path through
  `onChange`, `displayRender`, and `classNames`. Use it for a cascading
  hierarchy; use `TreeSelect` for checkbox-based hierarchical selection.
- `TreeNode.selectable` defaults to `true`. Set it to `false` to block
  selection in `Tree` and `TreeSelect` while leaving expansion available when
  the node is not disabled. In `TreeSelect`, disabled label/checkbox controls
  block click and Enter/Space selection without emitting `onValueChange` or
  closing the popover. Multiple selection excludes unselectable nodes from
  branch coverage and checked/indeterminate calculations. `disabled` remains
  the separate option that blocks both selection and expansion.
- `TreeNode.showCheckbox` overrides the inherited `TreeSelect.showCheckbox`
  default for an individual node. When the tree has a checkbox column, a node
  with its checkbox hidden keeps the same column spacing so child icons and
  labels remain aligned. TreeSelect keeps icons, names, and ReactNode labels in
  one horizontal row; use `getSearchText` when a ReactNode label needs local
  search text.
- `Tree.searchable` is opt-in and defaults to local filtering; matching
  ancestors expand while searching. Remote mode debounces `onSearch`, and the
  product owns requests and replaces `nodes`. String labels highlight matching
  text; use `getSearchText` for ReactNode labels, which remain custom-rendered.
  The shared search input's clear button uses `onClear`; pair it with
  `type="text"` and `role="searchbox"` to avoid a duplicate browser clear
  control. `Tree` uses indentation without connector lines; `showLines` is not
  supported. Use `indentSize` to adjust hierarchy spacing.
- `Tree.indentSize` controls the pixel indentation per hierarchy level. Its
  compact default is `12`; pass a product-derived value when the tree pane's
  available width changes. The full row remains clickable. Hover/selected
  backgrounds include the expander button on parent nodes and begin at the node
  icon or label on leaves, after the reserved expander column; preserve the
  same 7px total vertical padding and 42px minimum height for both row types.
- `DatePicker` values are `yyyy-MM-dd` strings. It supports inclusive or
  exclusive min/max dates, `disabledDate`, invalid/error states, and optional
  `showStartTime`/`showEndTime` with `HH:mm` or `HH:mm:ss` values.
  When its footer is shown, the dismiss action uses `common.close` ("Close" /
  "Đóng").
  `DateRangePicker` is the single-surface start/end control; `TimePicker`
  emits normalized 24-hour values even when it displays a 12-hour clock.
  `DateRangePicker` shows Today, This Week, This Month, This Year and Custom by
  default. Use `defaultPresets` to select a subset or `false` to hide all
  built-ins. Product-defined `presets` with `id`, translated `label`, and
  `getValue: () => DateRangeValue` are appended to the defaults. The shared
  This Week, This Month, and This Year presets cover their complete calendar
  period, including dates after today. The shared
  control renders the preset column and keeps selection in its draft until
  Apply. Manual date selection and month navigation activate the Custom
  preset; month and year captions open direct selection lists. Set
  `numberOfMonths={1}` for a compact calendar beside the presets. Its common
  locale keys live under `common.dateRange.*` (preset labels, Start/End labels,
  day count and validation); production can override them in `CommonProvider`
  resources through `mergeLocaleResources`. The footer uses `common.close`
  ("Close" / "Đóng") and `common.apply`; Close discards the draft.
- `MonthYearPicker` returns a controlled `yyyy-MM` value when the user clicks
  Apply. Month/year changes stay in a draft; Close, Escape, and popup dismissal
  discard it. The year can be changed before selection; inclusive
  `minMonth`/`maxMonth` bounds use the same `yyyy-MM` format. Its trigger uses
  `yyyy/MM` by default (for example, `2026/08`); pass `displayFormat` to change
  the trigger format. It never asks for a day, and display formatting does not
  change the value format.
- `InputMask` uses `9` for digits, `a` for letters, `*` for alphanumeric
  characters, and treats other characters as literals. Use `unmask` when the
  product needs the raw value.
- `InputNumber` emits `number | null` and supports decimal/currency mode,
  locale, min/max/step, fraction digits, prefix, suffix, disabled and
  invalid/error states.
- `Editor` owns the Tiptap instance and emits HTML through `onValueChange`.
  The product owns persistence and validation; configure the basic toolbar
  through `toolbar` and use `readOnly`/`disabled` for non-editable states.
- DataTable sorting is disabled by default. Set `enableSorting` on the table to
  enable it; individual columns can then opt out with native
  `enableSorting: false`, `sortable: false`, or `meta: { sortable: false }`.
  A non-sortable column has no sort icon/header button, Sorting-tab entry, or
  sort commands in its column menu. Use the explicit column capability for
  action/status/selection fields that do not have a meaningful order.
- Set `manualSorting` when the API owns the order of the supplied page. The
  table passes this through to TanStack, preserves the API row order, and still
  emits the complete controlled `SortingState` for Shift-click multi-sort.
  Product code owns serializing that state for the API, for example
  `sort=event_time,desc&sort=device_code,asc`.
- Set `showRowNumber` to render the shared display index. It is calculated from
  the current visible row order and page as `(page - 1) * pageSize +
  visibleRowIndex + 1`; it never mutates TanStack `row.index`. Use
  `showRowNumber={{ header, width, textAlign }}` to configure the synthetic
  column. It is not sortable, hideable, selectable, or groupable, so it does
  not change product row IDs, selection, or existing column visibility.

The standard server-side table composition is:

```tsx
<DataTable
  manualSorting
  showRowNumber
  enableSorting
  enableMultiSort
  sorting={sorting}
  onSortingChange={onSortingChange}
  columns={columns}
  data={rows}
/>
```

Keep page state, remote filters, API requests and sort-query serialization in
the product controller. Do not add a feature-specific STT cell or sort the API
page again in production code.

### ASCII loading

`AsciiSkeleton` is an opt-in loading placeholder and `AsciiReveal` decodes
real content when loading ends. Both are available from
`@cas/common-ui/shadcn` and re-exported from `@cas/common-ui`:

```tsx
import { AsciiReveal, AsciiSkeleton } from "@cas/common-ui/shadcn";

<DataTable loading loadingPlaceholder="ascii" {...props} />
<AsciiSkeleton variant="braille" lines={3} />
<AsciiReveal loading={isLoading} revealOnMount={false}>
  <Profile data={data} />
</AsciiReveal>
```

Components with built-in loading placeholders accept
`loadingPlaceholder="skeleton" | "ascii"`; the default preserves the existing
gray skeleton. A supplied `loadingSkeleton` ReactNode on `BaseLayout` or
`AdminTemplate` overrides the built-in choice. `AsciiSkeleton` renders
server-stable markup, is hidden from assistive technology, and honors reduced
motion. `AsciiReveal` leaves server-rendered content visible on hydration by
default, exposes `aria-busy` while loading, and cleans up its animation on
unmount. The product owns loading state and data fetching.

For standalone numeric metrics such as KPI counts, totals, and amounts, prefer
`AsciiReveal`. Keep the value in its real position and pass the product's
loading state. The default glyph shimmer remains available; use
`loadingAnimation="numeric-scramble"` to continuously cycle digits in a
formatted placeholder while loading. When loading ends, the exact value
decodes into view:

```tsx
<AsciiReveal
  loading={isLoading}
  loadingAnimation="numeric-scramble"
  loadingPattern="888,888 ₫"
  preset="terminal"
>
  <strong>{isLoading ? "888,888 ₫" : total.toLocaleString()}</strong>
</AsciiReveal>
```

The numeric scramble is hidden from assistive technology, honors reduced
motion, and stops as soon as loading ends. `loadingPattern` preserves grouping
and currency marks while replacing each digit; set it to match the final value's
formatted shape.

This is an optional presentation for standalone numeric metrics. Tables,
reports, page shells, and other built-in loading states keep the existing gray
skeleton by default unless the product explicitly opts into ASCII placeholders.

### FileUpload contract

`FileUpload` owns browse/drop interaction, client validation, previews, per-file
status/progress, retry and abort UI. The product owns the upload request:

```tsx
<FileUpload
  accept="image/*,.pdf"
  multiple
  maxFiles={5}
  maxSize={10 * 1024 * 1024}
  value={files}
  onFilesChange={setFiles}
  autoUpload
  upload={(file, { signal, onProgress }) =>
    uploadToApi(file, { signal, onProgress })
  }
  classNames={{ dropzone: "min-h-48", item: "bg-muted/30" }}
/>
```

Important callbacks are `onFilesChange`, `onValidationError`,
`onUploadComplete`, `onUploadError`, `onUploadAbort`, `onRemove`, and
`onDownload`. `className` styles the root; `classNames` supports `root`,
`dropzone`, `input`, `validation`, `header`, `list`, `item`, `preview`,
`content`, `progress`, `actions`, and `empty`. Do not upload files from a
`useEffect` or bypass the provided `AbortSignal`; cancel/retry behavior depends
on that contract.

## ImageGallery and ImageViewer contract

Use the public package exports for image collections and advanced viewing:

```tsx
import {
  ImageGallery,
  ImageViewer,
  type ImageGalleryImage,
} from "@cas/common-ui";

const images: ImageGalleryImage[] = [
  {
    src: "/images/image-1.jpg",
    thumbnail: "/images/thumb-1.jpg",
    alt: "Image 1",
    title: "Image 1",
    description: "Optional image description",
  },
  { src: "/images/image-2.jpg", alt: "Image 2" },
];

<ImageGallery images={images} columns={3} aspectRatio="landscape" />;
```

`ImageGallery` owns thumbnail presentation and opens the viewer at the clicked
index. Set `layout="grid" | "list"`, `columns={1..6}`, and
`aspectRatio="square" | "portrait" | "landscape" | "auto"` as needed.
`thumbnail` is optional and falls back to `src`; `alt`, `title`, and
`description` are forwarded to the viewer and optional gallery captions.
Provide `getImageLabel` when the product needs localized accessible trigger
names.

For a standalone controlled viewer, keep open/index state in the product:

```tsx
<ImageViewer
  images={images}
  open={open}
  index={activeIndex}
  onClose={() => setOpen(false)}
  onIndexChange={setActiveIndex}
/>
```

The shared viewer uses the official `yet-another-react-lightbox` Zoom,
Thumbnails, Fullscreen, Download and Captions plugins. Navigation, swipe,
keyboard control, pan, pinch zoom, reset zoom (`Ctrl/Cmd+0`), toolbar zoom
controls, wheel zoom and bottom thumbnail highlighting are owned by the
Lightbox. Open the viewer first, then scroll over the large image to zoom.
Do not add custom transform, pan, zoom, thumbnail, fullscreen or download
logic, and do not add Framer Motion for this interaction.

Use `lightboxProps` only for public Lightbox configuration that is not managed
by the shared component. For example:

```tsx
<ImageViewer
  images={images}
  open={open}
  onClose={() => setOpen(false)}
  lightboxProps={{
    zoom: { maxZoomPixelRatio: 4 },
    thumbnails: { height: 72 },
  }}
/>
```

`ImageGallery` passes the same settings through `viewerProps.lightboxProps`.
The product owns image data, API/storage concerns, permissions and localized
labels; common-ui owns the viewer interaction and accessibility behavior.

## Forms: React Hook Form and Zod

Use one `useForm` instance per form and validate through `zodResolver`:

```tsx
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import {
  Field,
  FieldError,
  FieldLabel,
  Input,
  Select,
} from "@cas/common-ui/shadcn";

const schema = z.object({
  name: z.string().trim().min(1, "users.validation.nameRequired"),
  team: z.string().min(1, "users.validation.teamRequired"),
});

const form = useForm({
  resolver: zodResolver(schema),
  defaultValues: { name: "", team: "" },
});
```

Use `register` for native-compatible inputs and `Controller` for `Select`,
`Checkbox`, `DatePicker`, `TimePicker`, `FileUpload`, and other controlled
components. Put `data-invalid` on `Field`, `aria-invalid` on the actual
control, and render `FieldError` beside the control. Translate schema messages
at the presentation boundary; never expose raw Zod objects or regexes.

For a `DialogCAS` footer outside the form, connect it with
`type="submit" form="form-id"`. Keep the dialog open and preserve the draft on
mutation failure. Use `disabledApply={!form.formState.isDirty}` (or the
product's equivalent dirty-state condition) when the default Apply action
should stay disabled until the form changes. Use `loadingFooter` while the
primary mutation is pending; it still shows loading, disables Apply, disables
Close, and locks the dialog body. `disabledApply` only disables Apply and does
not show loading or lock the body.

### Shared form primitives

`FieldLabel`, `FieldDescription`, and `FieldError` are shadcn-entrypoint
primitives, not separate catalog pages. Compose them inside one `Field` (or
`FormField` when its higher-level contract fits):

```tsx
<Field data-invalid={fieldState.invalid} data-disabled={isDisabled}>
  <FieldLabel htmlFor="email" required>
    Email
  </FieldLabel>
  <Input
    id="email"
    aria-invalid={fieldState.invalid}
    aria-describedby="email-help email-error"
    {...field}
  />
  <FieldDescription id="email-help">
    Use your work email address.
  </FieldDescription>
  {fieldState.error && (
    <FieldError id="email-error">{fieldState.error.message}</FieldError>
  )}
</Field>
```

The actual control owns `id`, `aria-invalid`, and `aria-describedby`; the
wrapper owns `data-invalid`. `FieldDescription` is for guidance, while
`FieldError` is for the current validation error. Do not create a product
`FieldLabel` or show only a toast for a field error.

## DataTable contract

`DataTable` does not own a global search input. Put the product-owned search in
`toolbarLeading`, keep its state in the product, then pass filtered rows or
remote results to `data`:

```tsx
const [query, setQuery] = useState("");
const filteredRows = rows.filter((row) =>
  Object.values(row).some((value) =>
    String(value).toLowerCase().includes(query.toLowerCase()),
  ),
);

<DataTable
  columns={columns}
  data={filteredRows}
  toolbarLeading={() => (
    <Input value={query} onChange={(event) => setQuery(event.target.value)} />
  )}
/>;
```

The filter trigger beside a column header is separate from global search. It
supports simple text search, faceted values, and opt-in operator filters.
`Enter` and `Apply` both commit the filter. The default popover layout shows
applied search values below the column header.

`DataTable.toolbarActions` stays declared by the table. Its
`toolbarActionsPlacement` prop defaults to `"auto"`, rendering `toolbarActions`
and the complete inline selection group in the page header inside `BaseLayout`
and in the table toolbar outside it. Set `"table"` to keep both in the table
toolbar everywhere, or `"page-header"` to prefer the page header and fall back
to the table toolbar outside `BaseLayout`. Function slots receive the current
TanStack Table instance. `toolbarLeading`, filters and built-in table controls
stay in the DataTable toolbar in every mode.

The BaseLayout breadcrumb uses its content width, capped at 40% of the content
area; header actions fill the rest. Below `40rem` of content width, the regions
stack at full width. Inline selection actions have a separate full row inside
the header action region. Custom action groups must allow wrapping with
`flex min-w-0 max-w-full flex-wrap gap-2`. Prefer one primary page action and
use the shared DropdownMenu for infrequent product commands; common-ui does
not automatically hide arbitrary ReactNode actions.

The View and Personalize controls use the independent `viewActionsPlacement`
prop, with the same `"auto"`, `"table"` and `"page-header"` values and a
default of `"table"`. They render as a `ButtonGroup` with View first and an
icon-only More button second; Personalize is in the More menu. `"auto"` sends
the group to the `BaseLayout` header when available; `"page-header"` prefers it
and falls back to the table toolbar outside `BaseLayout`. This setting does not
move `toolbarActions`, selection actions or built-in controls such as Pivot and
Chart. When both the table actions and view actions target the page header, the
View/More group stays after that table's inline selection group and
`toolbarActions`, including after rerenders. `BaseLayout.headerActions` remain
first.

Use DataTable capabilities deliberately:

- `toolbarLeading`/`toolbarActions` for product-owned search and actions;
- `enableRowSelection`, `bulkActions`, and `selectionDisplay` for selection;
- `enableColumnReordering`, `enableColumnResizing`, pinning and grouping for
  layout behavior;
- `virtualization` only with a constrained height and a stable row strategy;
- `persistence` for scoped advanced storage, not as a replacement for the
  product's domain state. Use a unique `tableId` when one page has multiple
  tables;
- `onRowSave`, `onCellSave`, `validateRow`, and `validateCell` for editing;
- `mobileLayout="scroll"` or the card layout according to the page use case.
- `onRowSelectionChange` when product code needs selected rows/IDs for a
  mutation; do not create a second checkbox column.

Do not put export behavior into the shared DataTable unless the product has a
separate approved contract. Keep filter, sorting, selection and editing state
accessible and keyboard-operable.

### DataTable selection actions

Use the structured `bulkActions` contract for every selected-row action. Each
entry must provide `id`, `icon`, `label`, `title`, and `onClick`; do not pass
legacy button JSX or partial action objects. Set the optional `size` to
customize the button; it defaults to `icon` in bubble mode or `sm` in inline
mode:

```tsx
<DataTable
  enableRowSelection
  bulkActions={[
    {
      id: "archive",
      icon: <Archive />,
      label: t("common.archiveSelected"),
      title: t("common.archiveSelected"),
      onClick: async (selectedRows) => archiveRows(selectedRows),
      className: "bg-amber-600 text-white",
    },
  ]}
  selectionDisplay="bubble"
/>
```

The same action renders icon-only with its `title`/tooltip in the floating
selection bubble, and icon plus label with the same accessible title/tooltip
in the inline selection toolbar. `className` is action-specific so production
can customize the button color without creating another action surface.

`selectionDisplay="inline"` renders the selected-row summary, clear-selection
control, edit-selected action when available, and bulk actions together. This
complete selection group follows `toolbarActionsPlacement` alongside
`toolbarActions`: it moves into the `BaseLayout` header for
`"auto"`/`"page-header"` and stays in the table for `"table"`. Outside
`BaseLayout`, `"auto"` and `"page-header"` fall back to the table toolbar.
Selection resolved from the shared layout preference or legacy
`selectionBubble={false}` follows the same placement. The clear-selection
button and selected-count badge use the same `rounded-md` radius as the shared
`Button`; do not override them to `rounded-full` in product code.

The shared Settings page/drawer exposes `LayoutPreferences.selectionDisplay`
with `"bubble"` and `"inline"` choices. `AdminTemplate` provides this
preference through the layout context, and a `DataTable` with
`enableRowSelection` uses it when no per-table `selectionDisplay` or legacy
`selectionBubble` override is supplied. The global default is `"inline"`, and
resetting Theme Settings restores the inline toolbar. Theme Settings defaults
the sidebar to `"inset"` and the layout to `"compact"`.

### DataTable row selection output

`enableRowSelection` keeps checkbox selection internal by default for backward
compatibility. When product code needs the selected cards/rows, pass the
optional `onRowSelectionChange` callback:

With `enableRowSelection`, DataTable memoizes unchanged row subtrees during
checkbox updates by default. This keeps selection responsive on dense tables;
the selected row and any parent whose partial-selection state changes still
render. Keep a stable `getRowId` for selection. Set
`memoizeRowsOnSelectionChange={false}` only when custom cells read another
row's selection or the complete selection map, because those cells must update
for every selection change.

```tsx
<DataTable
  columns={columns}
  data={cards}
  getRowId={(card) => card.uuid}
  enableRowSelection
  selectRowOnClick
  onRowSelectionChange={({ selectedRows, selectedRowIds, rowSelection }) => {
    setSelectedCardIds(selectedRowIds);
    setSelectedCards(selectedRows);
    setSelectionState(rowSelection);
  }}
/>
```

The callback runs after a row checkbox, select-all checkbox, or row click
through `selectRowOnClick` changes selection. `getRowId` is the selection key;
do not use array indexes for product mutations. The payload is
`DataTableRowSelectionChangePayload<TData>`:

- `selectedRows` contains selected row objects from the currently supplied
  `data`. With server-side pagination, it therefore contains only selected rows
  present on the current page.
- `selectedRowIds` contains all selected IDs retained internally, including IDs
  selected on other pages.
- `rowSelection` is the complete `{ [rowId]: boolean }` map.

Selection state remains internal when the callback is omitted. Existing
checkbox, select-all, bulk-action and row-click behavior must continue to work;
product code should consume this callback instead of rendering a custom
selection checkbox column.

Set `showSelectAllDataDropdown` to show the selection-header menu with
`Select All` and `Deselect All`; it defaults to `false` and requires
`enableRowSelection`. These actions operate on all records in the product's
current API query; the adjacent header checkbox still operates on the current
page. Use `onAllDataSelectionChange` for the generic server-wide selection
contract:

```tsx
<DataTable
  enableRowSelection
  showSelectAllDataDropdown
  getRowId={(user) => user.id}
  onAllDataSelectionChange={({ allSelected, excludedRowIds }) => {
    setDeletePayload({
      deleteAll: allSelected,
      except: excludedRowIds,
    });
  }}
/>
```

While all data is selected, unchecking rows adds their stable IDs to
`excludedRowIds`; checking them again removes those IDs. Newly loaded pages
select every row except those exclusions. The header checkbox applies this
behavior to its current page. `Deselect All` clears the global mode and all
selected rows. Product code owns the API request and must provide a stable
`getRowId` for server-side pagination.

### DataTable cell editing

Use `editMode="cell"` when each value should be edited independently. Set
`meta.editable: true` only on the leaf columns that may be edited:

```tsx
const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "id", header: "ID" },
  { accessorKey: "name", header: "Name", meta: { editable: true } },
];

<DataTable
  columns={columns}
  data={rows}
  getRowId={(row) => row.id}
  editMode="cell"
  editActions={{ placement: "cell" }}
  onCellSave={async ({ rowId, columnId, value }) => {
    await updateCell(rowId, columnId, value);
  }}
/>;
```

In cell mode, the shared table displays a Pencil affordance and opens the
editor when the user clicks the Pencil or double-clicks an editable cell.
`editActions={{ placement: "cell" }}` renders accessible Save and Cancel
buttons inside the editor. If explicit cell actions are omitted, Enter or
leaving the editor commits the cell; Escape cancels it. Do not add a second
product action surface or a global `editingCell` state.

Use `validateCell` for independent field validation and keep the error beside
the editor. Use `validateRow` only when validation depends on other fields.
For a custom editor, use `column.meta.renderEditCell` and consume its
`{ value, onChange, error, row, rowId, columnId, draft }` context:

```tsx
{
  accessorKey: "status",
  header: "Status",
  meta: {
    editable: true,
    renderEditCell: ({ value, onChange }) => (
      <select
        value={String(value ?? "")}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="Active">Active</option>
        <option value="Draft">Draft</option>
      </select>
    ),
  },
}
```

When a column uses `accessorFn`, it is a read-only mapping and has no automatic
reverse setter. The editor initializes from the accessor result, and
`onCellSave.value` contains the edited value. Persist that value into the
actual source field in product code; do not expect `draft[columnId]` to update
the field used by the accessor:

```tsx
const sourceField = { card_id: "data", card_name: "name" } as const;

onCellSave={({ rowId, columnId, value }) => {
  const field = sourceField[columnId as keyof typeof sourceField];
  setCards((current) =>
    current.map((row) =>
      row.id === rowId ? { ...row, [field]: String(value ?? "") } : row,
    ),
  );
};
```

Use `editMode="row"` for one row and `editMode="multiple"` for batch/current
row editing. Those modes use the shared toolbar and `onRowSave`/`onRowsSave`
contracts; do not mix their toolbar actions with per-cell Save/Cancel unless
the product has a deliberate, clearly separated workflow.

Sorting is disabled by default. Enable it explicitly on the table with either
`enableSorting` or `enableSorting={true}`:

```tsx
<DataTable
  enableSorting
  columns={[
    { accessorKey: "name", header: "Name" },
    { accessorKey: "actions", header: "Actions", enableSorting: false },
  ]}
  data={rows}
/>
```

When table sorting is enabled, columns are sortable unless they opt out with
`enableSorting: false`, `sortable: false`, or `meta: { sortable: false }`.
Keep sorting disabled for action, status, selection, or other columns where an
ordered interaction is not meaningful.

### Spreadsheet selection and clipboard

Opt in when users need to review or edit cell blocks. Each paste or fill is
parsed and validated in full, then sent through one onCellsSave callback.
Every destination column must set meta.editable: true; the product owns the
batch mutation and updates data after it succeeds. A typical setup is:

    <DataTable
      columns={columns}
      data={rows}
      getRowId={(row) => row.id}
      enableCellSelection
      enableClipboard
      onCellRangeChange={setCellRange}
      validateCell={({ value }) => Number(value) < 0 ? "Amount cannot be negative" : undefined}
      onCellsSave={(changes) => saveBatch(changes)}
    />

Clipboard values use TSV with quoted tabs, newlines and double quotes.
column.meta.getClipboardValue formats copied values, while
column.meta.parseClipboardValue parses pasted strings. The default
maxClipboardCells limit is 10,000. A validation or save failure leaves the
range selected and reports the error; no partial batch is sent.

### Block data source and virtualization

For large remote datasets, use dataSource instead of paging the full result
into data. It enables infinite scrolling, server-owned sorting/filtering,
block cancellation and an LRU cache. The defaults are 100 rows per block and
10 cached blocks:

    const dataSource: DataTableDataSource<Row> = {
      blockSize: 100,
      maxBlocksInCache: 10,
      loadRows: async ({ startRow, endRow, sorting, filters, signal }) => {
        const result = await api.list({ startRow, endRow, sorting, filters, signal });
        return { rows: result.rows, total: result.total };
      },
    };

    <DataTable columns={columns} dataSource={dataSource} mobileLayout="scroll"
      virtualization={{ enabled: true, height: 480, overscan: 5, columnOverscan: 2 }} />

The loader owns the API call; DataTable owns block scheduling, stale-request
cancellation and cache eviction. total may be omitted while the server does
not know the final row count. This mode uses server sorting and filtering and
does not show the pagination footer. Client-side pivoting is unavailable while
using a block source because the complete dataset is not loaded.
Client-side virtualization measures rendered row heights and windows columns
when enabled; pinned columns remain visible, and grouped headers retain their
full column layout.

### Pivot, charts and detail rows

Pivot only a fully loaded client dataset. Use multiple row dimensions, one
column dimension and one or more measures. Built-in measures are sum,
average, count, min and max; pivotAggregations can add named aggregation
callbacks. Pivot state is included in named views:

    <DataTable
      columns={columns}
      data={allRows}
      enablePivot
      enableCharts
      initialPivotState={{
        rowDimensions: ["region", "owner"],
        columnDimension: "quarter",
        measures: [{ columnId: "revenue", aggregation: "sum" }],
      }}
      onPivotStateChange={setPivotState}
    />

enableCharts adds bar, line and pie charts for the selected cell range or
pivot result. It does not add export behavior; use toolbarActions for a
product-owned export action.

Use detail.render(row) for synchronous content or detail.load(row, signal)
for asynchronous content. Detail content may be any React node, including a
nested table. The loader receives an AbortSignal; collapsing a row or
unmounting the table aborts its request. Multiple detail rows can remain open
unless multiple: false is set.

### DataTable filtering and server data

There are three deliberately separate search/filter surfaces:

1. `toolbarLeading` is product-owned global search. Keep its query state in
   the product and pass the resulting local rows or remote query result to
   `data`. Do not add `globalFilter`, `defaultGlobalFilter`, or
   `onGlobalFilterChange` to `DataTable`.
2. The filter button in an individual column header edits that column's
   `columnFilters` state. Simple text/search filters show an input; operator
   dropdowns are shown only when the column opts into an operator filter.
   `Enter` and `Apply` commit; Clear removes that column's filter.
3. The optional `filters` prop is an array of product-composed faceted filters,
   not a replacement for the per-column filter popup. Each item supplies a
   `columnId`, label, options, and optional visible-label limit.

Use `filterDisplay="row"` for dense tables where selected values should not
expand the header. The shared row renders compact controls under the matching
leaf column; text filters commit with Enter. Remote compact search filters also
commit after their configured debounce delay, and local compact search filters
default to the same 300ms delay. Faceted filters open their option picker.
`filterDisplay="popover"` is the default. Its funnel button sits at the
trailing edge of each filterable header. Applied search values and faceted
selections appear below their matching columns in a scrollable list capped at
`4.5rem`. Removable chips disappear immediately. DataTable commits chip
removals together after one second without another removal. Use `"both"` to keep
compact row controls and header popovers available.

Filter-row alignment is independent of the data column alignment. Use
`filterRowTextAlign="start" | "center" | "end"` when the product needs a
different alignment; its default is `"center"`. This setting only affects the
per-column filter row, not the column header or body cells.

The row is capability-driven: it only renders controls for visible,
filterable leaf columns; the checkbox selection column and group header cells
remain empty. The filter row is not global search. Keep product-owned global
search in `toolbarLeading`, and keep remote/local filtering behavior in the
column metadata and product query layer. Use the row when long selected values
would make a multi-column header unstable; use the popover when vertical
density is more important.

In `"row"` and `"both"`, faceted triggers show selected option labels. Set
`column.meta.filter.maxVisibleLabels` to switch those triggers to a compact
count after the configured number of labels is exceeded. The default
`"popover"` layout shows every applied value in the scrollable row.
Set `column.meta.filter.placeholder` for a per-column empty label such as
`Lọc theo kích thước`; it is used by the compact row trigger and the popup
search/value input. `Apply` commits pending faceted selections to the table.
Dismissing the popup through an outside click or Escape rolls back pending
selections.

The faceted popup shows a draggable scrollbar whenever its option list
overflows. The Clear/Apply footer stays visible while users scroll.
Option labels wrap across lines. The popup width follows its content with
a small readable minimum and is constrained by the viewport. Production can
override the surface/width with `column.meta.filter.popupClassName`, for
example `"w-80"`; the shared `min-w-56` remains unless another `min-w-*` class
is explicitly supplied. Do not add custom truncation or a second filter footer.

Column filters are opt-in. A column does not render a header filter trigger,
filter-row control, mobile filter, or personalization filter entry unless it
sets `enableColumnFilter: true`. Configure the filter in the same column:

```tsx
import { Search01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

{
  accessorKey: "owner",
  header: "Owner",
  enableColumnFilter: true,
  meta: {
    filter: {
      variant: "search",       // default simple input
      mode: "local",           // or "remote"
      debounceMs: 300,          // defaults to 300ms for remote and local search
      startContent: <HugeiconsIcon icon={Search01Icon} aria-hidden="true" />,
      placeholder: "Search owner...",
    },
  },
}
```

For `mode="local"`, TanStack filters the supplied `data`. For `mode="remote"`,
the table emits `onColumnFiltersChange` and does not filter rows itself; the
product must call its API, handle loading/error/empty state, and pass the new
page of rows back through `data`. Compact remote and local `variant: "search"`
filters emit after `debounceMs` (300ms by default); local search continues
filtering the supplied data in the browser. Enter commits immediately and Clear
cancels a pending timer; `debounceMs: 0` commits synchronously.
`startContent` renders leading content inside the shared input group. For
remote faceted options, use the filter's `loadOptions({ search, cursor, signal })`
contract and abort stale requests.

Compact search inputs stay synchronized with their applied `columnFilters`
when persistence hydrates after the first render. This includes string values
and operator values such as `{ operator: "contains", value: "..." }` or ranges
with `valueTo`. The component preserves an in-progress user edit when restored
state arrives. Clearing a compact search removes that column from
`columnFilters` immediately and cancels its pending debounce.

DataTable opens with its initial column filters by default. Saved views are
applied when the user chooses Apply. A table can opt in to restoring its last
ad hoc filters by including `"filters"` in `persistence.include`.

For product-owned server queries that opt in to persisted column filters,
`onColumnFiltersChange` reports user changes; persistence hydration does not
invoke it. Use `onPersistenceHydrated` to initialize the controller's filter
state before enabling the first API query. It receives the restored
`ColumnFiltersState` when saved filters are available, or the current
`initialColumnFilters` when there is no saved filter state. Keep the initial
query disabled until this callback has updated the product query state, then
enable it. Map filters in the product controller/query layer; do not read the
DataTable storage key or add a second persistence implementation.

```tsx
const [queryState, setQueryState] = useState({
  filters: initialColumnFilters,
  filtersReady: false,
});
const result = useUsersQuery(toUserQuery(queryState.filters), {
  enabled: queryState.filtersReady,
});

<DataTable
  columns={columns}
  data={result.data ?? []}
  initialColumnFilters={initialColumnFilters}
  onPersistenceHydrated={(filters) =>
    setQueryState({ filters, filtersReady: true })
  }
  onColumnFiltersChange={(filters) =>
    setQueryState((current) => ({ ...current, filters }))
  }
/>
```

Faceted filters allow multiple selected values by default. Set
`meta.filter.selectionMode` to `"single"` for a mutually exclusive option
picker; the emitted filter value remains a `string[]` containing zero or one
value, so existing `onColumnFiltersChange` consumers remain compatible.
Use `meta.filter.requireSelection: true` to keep at least one selected
option when editing the picker or removing applied chips. Supply the
starting selection through `initialColumnFilters`.
For local faceted filters, the shared picker also renders a Select all option
that selects or clears all loaded options. Set `meta.filter.isShowSelectAll: true`
to opt in for remote filters as well. In remote mode, Select all selects or
clears only the options currently loaded in the picker; it does not represent
the complete server-side option set. The option is never rendered for
single-selection filters.
When `maxVisibleLabels` collapses the selected labels, the component uses the
`filter.selectedCount` translation key with the `{{count}}` interpolation.
For a selected remote value, the displayed label comes from `options` or
from options previously loaded by this mounted filter, even when a later search
replaces the popup results. After a page reload or remount, include the selected
`{ value, label }` in `meta.filter.options` if it is not in the current result
set.

Use `meta.filter.renderOption(option)` with `variant: "faceted"` to render
display content beside the shared checkbox. It works for both `options` and
results from `loadOptions`. For a name with an email beneath it, look up the
email in product data by `option.value` and return two spans. The picker owns
selection, keyboard interaction and Apply/Clear. Returning `null` or
`undefined` uses `option.label`. Applied chips use `label`, and the filter
emits the selected `value` strings. Local search matches `label` and `value`.
Handle remote searches for extra display fields in `loadOptions`.

For a production-specific filter UI, set meta.filter.variant to "custom" and
provide meta.filter.renderEditor. The renderer receives value, onChange,
onApply, onClear, onCancel, and compact; it supplies editor content while the
shared DataTable keeps ownership of the popover, filter row, mobile layout,
pending state, Apply/Clear/Cancel actions, accessibility, and keyboard
behavior. For local custom values, provide a compatible column filterFn; for
remote mode, serialize the emitted value in the product's filter/query layer.
In `filterDisplay="popover"`, use `meta.filter.getAppliedLabel(value)` to show
an applied custom value as a removable chip under the header. Return
`undefined` to omit the chip. Removing it clears the column filter when
clearing is enabled. Set `meta.filter.clearable: false` to hide shared clear
controls and require an applied value. Set `initialColumnFilters` when a value
must be present on first render. The custom editor receives `clearable` for
its nested controls.

`DataTable` does not have a built-in remote row `queryFn` in the public catalog
API. Keep server pagination, global search, request cancellation, total count,
and retry in the product controller/query layer. Use `page`, `onPageChange`,
`pageSize`, `onPageSizeChange`, and `totalElements` to connect the table to that
layer. `page` and `onPageChange` are 0-based by default; set
`startPageZero={false}` when a legacy product's server query state is 1-based.
The shared pagination UI and Go to page input remain 1-based in either mode.
While `loading` is true, a controlled table retains the last known
`totalElements` when the query temporarily supplies `0`, keeping the
pagination footer stable during page transitions.

### DataTable column, group and personalization behavior

- `enableColumnReordering` uses direct swap semantics: drag a leaf header onto
  another leaf header and the two columns exchange positions. It is not a
  before/after insertion API. The personalization dialog uses the same swap
  behavior and also provides keyboard arrow controls.
- `enableColumnResizing` supports leaf and column-group resize handles. Use
  `initialColumnSizing`, controlled `columnSizing`, and
  `onColumnSizingChange` when the product needs to coordinate widths.
- `enableColumnPinning` adds pin-left/pin-right controls. Do not recreate a
  pinning menu in the product; use the shared View/column menu.
- `enableRowGrouping` only exposes the Group tab and group controls when the
  table has groupable columns. Grouping is row grouping, not a replacement for
  nested `TreeTable` data.
- The View/Personalize dialog opens on the saved-view list. Users choose
  `Apply`, `Edit`, or `Delete`; `Create view` opens the capability-driven
  editor for columns, sorting, filters and grouping. The editor shows only
  capabilities supported by the current table, and `Cancel`/dismiss restores
  the snapshot from before editing. A product should not force an empty Group
  or Filter tab into a table that has no groupable/filterable columns.
- `disableView` hides both the View and Personalize actions while leaving the
  table's data and layout behavior unchanged.
- Non-checkbox leaf headers open the shared column action context menu on
  right-click (or the keyboard context-menu command), with sort
  ascending/descending, group, auto-fit, pinning and hide actions where the
  capability is enabled. The persistent three-dot button is intentionally not
  rendered so dense headers stay compact. A checkbox selection column is a
  special selection column and must not receive the normal data-column menu.
- `DataTableStorageAdapter` is an injectable `{ getItem, setItem }` adapter for
  tenant/session/SSR/test storage. The default is `window.localStorage` when
  available. It scopes and separates persistence keys; it does not replace
  DataTable's built-in persistence or the product's server state. Default
  persistence keys include `CommonProvider.config.projectId` and `userId` when
  available; custom adapters should preserve the supplied key. Pass a stable
  `tableId` when one page contains multiple tables.

```tsx
const storage: DataTableStorageAdapter = {
  getItem: (key) => sessionStorage.getItem(`tenant:${tenantId}:${key}`),
  setItem: (key, value) =>
    sessionStorage.setItem(`tenant:${tenantId}:${key}`, value),
};

<DataTable
  tableId="orders"
  persistence={{
    storage,
    include: [
      "pageSize",
      "sorts",
      "filters",
      "hiddenColumns",
      "columnOrder",
      "columnWidths",
      "columnPinning",
      "grouping",
    ],
  }}
  columns={columns}
  data={rows}
/>;
```

The virtualization option with enabled=true and a constrained height requires
a stable row strategy. It measures visible row heights and can window columns
while keeping pinned columns rendered. Use dataSource when the table should
schedule and cache remote row blocks; the product still owns the API request
and its domain query semantics. The old virtualization.mode option remains
accepted for compatibility and is deprecated.

## Screens: pages, dialogs and ClueTip

Every product screen follows `regular-web-fe.md` (shipped in the package:
`node_modules/@cas/common-ui/regular-web-fe.md`). In short:

- Mount `PageRuntimeProvider` once inside `CommonProvider` with the product `api`
  (`get/post(path, data, { module, viewId, showMask })`), `dialogs`
  (`import.meta.glob("./dialogs/**/*.tsx")`) and optional `translate` / `onViewMount`.
- A route page is `export default BaseView({ module, viewId, title, description, dictionary, apis }, (page) => ...)`;
  texts come from `page.t(key)`, calls from `page.get` / `page.post`, feedback from
  `page.toast.*` and `page.confirm(...)`. Every `apis` entry is `<METHOD>@<path>`
  (`"POST@device-gateways/{id}"`); get/post warn about (or, with `apiCheck="error"`, reject)
  calls missing from `apis`.
- A dialog is `export default defineDialog(definition, (dialog, props) => <Dialog open={props.visible} ...><DialogCAS anchor={props.anchor} .../></Dialog>)`,
  opened with `page.showDialog("<module>/<Name>Dialog", { anchor: event.currentTarget, onSaved })`.
- `defineSubPage` (tab/panel), `defineComponent` (reusable block with its own view id and
  dialogs) and `BasePage` (layout shell, no view id) follow the same definition shape.
- `ClueTip` is the comic-style hint bubble with a tail pointing at its child
  (`trigger` click | hover | manual). `DialogCAS anchor` opens a dialog next to the clicked
  element with the same tail; it stays centred when there is no room or below 640px.
- Never hard-code texts, never call `fetch`/`axios` from a screen, never add another UI library.

## Dialogs, popovers and services

`DialogCAS` is used inside the shared `Dialog` root:

```tsx
<Dialog open={open} onOpenChange={setOpen}>
  <DialogCAS
    title={t("users.edit")}
    disabledApply={!form.formState.isDirty}
    loadingFooter={isSaving}
    onClickApply={() => void form.handleSubmit(save)()}
  >
    {formContent}
  </DialogCAS>
</Dialog>
```

Use `useCommon().service` or the dedicated hooks:

```tsx
const { toast, dialog, loading } = useCommon().service;
toast.success(t("common.saved"));
await dialog.confirm(t("users.confirmDelete"), { onConfirm: removeUser });
loading.start("users");
loading.stop("users");
```

Use `toast.promise` for a single loading-to-success notification. For failed
create/update/delete/move mutations, show the normalized error through the
shared dialog service and preserve the form/table context. Do not create raw
document listeners or custom `z-index` values for overlays.

`DialogCAS animateResize` defaults to `true`. Set `animateResize={false}` to
resize immediately. The shared surface interpolates its measured width/height over 220ms,
fades in the new body, and respects `prefers-reduced-motion`. Keep the same
`Dialog` root and key; the product still owns state and target `style`/classes.
Initial opening and viewport resizing remain immediate. Interrupted transitions
continue from the visible size, and unsupported browsers resize immediately.

`DialogCAS` accepts plain `description` content and renders it with the shared
`DialogDescription` primitive. If a consumer passes an already wrapped
`DialogDescription`, it is preserved without nesting.

When passing a custom `footer`, provide action buttons as sibling children in
a fragment; do not wrap them in another `<div>`. `DialogCAS` already wraps the
footer content in the shared `DialogFooter`, and the Theme Settings
`Dialog actions` preference (`primary-start` / `primary-end`) only reorders
matching direct child actions. Use `variant="outline"` for the secondary
action and `variant="default"` for the primary action. An extra wrapper stops
the common action-order rule from reaching the buttons:

```tsx
<DialogCAS
  title={t("users.edit")}
  footer={
    <>
      <Button type="button" variant="outline" onClick={closeDialog}>
        {t("common.closeDialog")}
      </Button>
      {canSave ? (
        <Button type="button" variant="default" onClick={save}>
          {t("common.save")}
        </Button>
      ) : null}
    </>
  }
>
  {formContent}
</DialogCAS>
```

The shared footer supplies the responsive stacked-on-mobile, centered-row
layout. Use `classNames.footer` for container-level styling. Build a separate
`data-slot="dialog-footer"` wrapper only when composing a custom footer
outside `DialogCAS`.

`CommonProvider` mounts the shared Sonner `Toaster`, dialog service, and
`TooltipProvider`; do not mount a second global `Toaster` or
`TooltipProvider`. Prefer `useToast()` so theme, duration, icons, and locale
remain consistent. Do not import `sonner` directly from a product; if the
product needs a missing notification capability, extend the common service
contract instead of bypassing it.

For `Popover`, `Sheet`, `Drawer`, `AlertDialog`, `DropdownMenu`, `Select`,
`Combobox`, `TreeSelect`, `DatePicker`, and `Tooltip`, compose the public
shadcn primitives and let their Portal use the shared z-index tokens. For
`Dialog`, use `DialogCAS` when the standard CAS header/body/footer is wanted;
use the lower-level `DialogContent` composition only when the product needs a
different structure, such as `SidebarDialogLayout`'s two-pane body. That
layout still uses the shared `DialogCASHeader`, `DialogCASBody`, and
`DialogCASFooter` slot components so its title, description, icon, spacing and
footer composition stay consistent with `DialogCAS`.

### SidebarDialogLayout

Use `SidebarDialogLayout` for a dialog whose body has a section sidebar, such
as tenant profile, settings, or device detail. The product owns section data,
translations, permissions, active-section state, content, and footer actions;
common-ui owns the dialog, shared CAS header/body/footer slots, sidebar menu,
responsive geometry, scrolling, and accessibility.

Its public API includes the dialog-level icon:

```tsx
import type { DialogCASProps, SidebarDialogSection } from "@cas/common-ui";

type SidebarDialogLayoutProps<T extends string> = {
  open: boolean;
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: DialogCASProps["icon"];
  sections: SidebarDialogSection<T>[];
  activeSection: T;
  onSectionChange: (section: T) => void;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
  ariaLabel?: string;
  sidebarLabel?: string;
  className?: string;
  contentClassName?: string;
  footer?: React.ReactNode;
};
```

Pass Hugeicons data directly to `SidebarDialogLayout.icon`; it follows the
same icon contract as `DialogCAS.icon`:

```tsx
import { SidebarDialogLayout } from "@cas/common-ui";
import { Building03Icon } from "@hugeicons/core-free-icons";

<SidebarDialogLayout
  open={open}
  title={t("device.detail")}
  description={t("device.description")}
  icon={Building03Icon}
  sections={sections}
  activeSection={activeSection}
  onSectionChange={setActiveSection}
  onOpenChange={setOpen}
>
  {content}
</SidebarDialogLayout>;
```

`SidebarDialogSection.icon` is a different contract: it expects a React
component because the sidebar renders it as `<Icon />`. When using Hugeicons
free-icon data for a section, wrap it with `HugeiconsIcon` at the product
boundary. The layout's dialog-level `icon` must not be wrapped; it is passed
through the shared Hugeicons adapter.

`SidebarDialogLayout` intentionally does not render the full `DialogCAS`
wrapper because its body needs the custom two-pane grid and independent
sidebar/main scrolling. Plain `description` content passed to `DialogCAS` is
rendered with the shared `DialogDescription`; an already wrapped
`DialogDescription` is preserved without being nested.

## Theme, styling and accessibility

Use semantic tokens (`bg-background`, `bg-muted`, `text-foreground`,
`text-muted-foreground`, `bg-primary`) and the component's `className` or
`classNames` slots. Preserve focus rings, invalid states, disabled states and
reduced-motion behavior. Composite components should expose stable
`data-slot`, `data-state`, `data-invalid`, `data-disabled`, or
`data-loading` hooks where supported.

Use the shared overlay layers. Do not add `z-9999`, replace a shared Portal,
or put a popup inside an `overflow-hidden` wrapper. Give every icon-only
control an accessible label and connect labels, descriptions and errors with
`htmlFor`, `aria-describedby`, and `aria-invalid`.

## Locale and responsive behavior

Configure `vi-VN` and `en-US` (or the product-supported locales) through
`CommonProvider`. Merge product resources with common resources and keep common
fallbacks for table, filter, dialog, loading and pagination labels.

Use the shared responsive primitives and keep mobile flows usable at narrow
widths. Test 320×568, 375×667, 390×844, 768×1024, 1024×768, 1280×720,
1440×900 and 1920×1080. Tables, trees, dialogs, sheets and file upload must
not create accidental page overflow or hide keyboard focus.

## Agent workflow

Before changing production code:

1. Read this file and the relevant catalog page at
   `/?page=component-catalog&component=<Component>`.
2. Inspect the public export and API type before creating a wrapper.
3. Reuse common-ui behavior and pass product data, callbacks, translations and
   class hooks instead of copying internal source.
4. Add or update a focused product test for the behavior being changed.
5. Verify keyboard, screen reader naming, loading, empty, error, disabled and
   responsive states.

For package changes, update the component implementation, public export, docs,
locale keys and tests together. Run:

```bash
npm run typecheck
npm run lint
npm test -- --run
npm run build
npm run build:playground
npm run check:component-inventory
npm run check:component-docs
npm run check:responsive
npm run test:e2e
```

Do not silently change the public contract. If a requested behavior needs a
new API, document the product ownership boundary and update the catalog/API
guide in the same change.

## UI element declaration additions

See `docs/ui-element-contract.md`. Root `Select2Combobox` implements the Select2-backed CBO contract; existing React Select/Combobox APIs remain available. `DropdownMenu openOnHover` enables DD-render-show. DataGrid adds editable columns, createRow, onSave, onDelete, ref.saveChanges(), rowActions and lazy tree configuration. Load only in onLoadData; do not duplicate API calls from onQueryChange. Products own translations, scoped APIs and mutations.

`Select2Combobox.addAction` is optional CBO.ADD: icon-only, caption-height, with a required translated accessible label. The product callback opens the other feature dialog; omit the action when BA does not require it or permission is absent. Never pass visible text as the icon.


## BaseView and BasePage naming

Use `BaseView(definition, render)` for independently permissioned views and
`BasePage(definition, render)` for supporting UI without its own view privileges.
They are React factories; `BaseLayout` remains the visual layout component.
Public types are `BaseViewDefinition`, `BaseViewContext`, `BasePageDefinition`
and `BasePageContext`. The previous names `definePage` / `defineContainer` and
their definition/context types remain deprecated compatibility aliases.
This rename preserves existing runtime behavior. BasePage currently still accepts
a module in its definition; automatic nearest-parent-view API delegation and
separate immediate-parent/parent-view accessors require a further implementation.
Do not treat a supporting page as permission to bypass backend authorization.


## Route and dialog presentation

BaseView and BasePage are reusable content factories. Neither is restricted to
route-only rendering: the returned component can be mounted as a route element
or inside DialogContainer. DialogContainer accepts either component in its body;
it is a presentation shell and does not redefine view privileges or API context.
A BaseView shown in a dialog retains its own module/viewId and permissions.
A supporting BasePage must use its nearest parent BaseView according to the
owner contract; automatic owner resolution is a separate runtime implementation
and is not supplied by the dialog shell itself.

```tsx
<DialogContainer open={open} onOpenChange={setOpen} title="Users">
  <UsersView />
</DialogContainer>

<DialogContainer open={editing} onOpenChange={setEditing} title="User editor">
  <UserEditorPage />
</DialogContainer>
```

UsersView is created with BaseView and UserEditorPage with BasePage. The app owns
route URL/parameters, dialog visibility and instance data passed as props. Reusable
content must not require a route URL just to render inside a dialog.


## Shared Excel transfer

Use `ExcelExportMenu`, `ExcelImportPanel` and `ExcelImportDialog` from the root export. Declare `EXCEL_OPERATIONS` in the nearest BaseView manifest with import/export actions. BasePage owns no independent APIs; its get/post/put/delete delegate to getParentView(). getParentPage() returns the direct caller. Both base factories render on routes and in DialogContainer; showDialog preserves this chain and unmounts on hide.

The default adapter calls POST sy/excel/uploads, POST sy/excel/jobs/{id}/mapping, POST sy/excel/jobs/{id}/start, GET sy/excel/jobs/{id}, GET sy/excel/jobs/{id}/errors and POST sy/excel/export. Product APIs may provide ExcelTransferApi instead. The BE common DI service owns parsing, validation, background jobs, status and artifacts; each shared API handler is one line.

Use Tailwind and shared theme tokens. Import polling is serial, abortable and displays DB percentages; closing stops observation without cancelling the worker. BE messages are displayed directly. Error workbook links require a ready authorized artifact. saveExcelBlob rejects JSON/error MIME. Template export needs import rights; report export needs export rights.




### Nested modal appearance

Dialog/DialogCAS/DialogContainer and common service alerts share one modal stack
with Sheet/Drawer. The active surface sits above one neutral backdrop covering
all parent dialogs, without blur or cumulative scrims. Light mode uses 28% for
the first modal and 22% for nested modals; dark mode uses 40% / 28%. Products can
override `--modal-backdrop`, `--modal-nested-backdrop`, `--modal-border` and
`--modal-shadow` after the shared CSS. Avoid adding a second product backdrop.
Desktop nested DialogContent preserves 32px parent edges when there is room;
compact parents and mobile keep their existing sizing. Common service alerts
use the same hierarchy and return focus to the opener after closing. The
playground `/?page=dialog-nested` exercises these cases.

### Grouped row selection

With `enableRowGrouping` and `enableRowSelection`, DataTable renders group checkboxes in the same selection column as leaf rows. A group checkbox selects/deselects all descendants, including collapsed rows, and shows an indeterminate state for partial selection. Checkbox clicks do not expand/collapse groups. Products should not add group checkboxes to domain columns.
