import {
  PrimitiveKind,
  SceneFolderRecord,
  SceneGroupRecord,
  SceneObjectKind,
  SceneObjectRecord,
} from '../types/forma';
import {getDelkaDefinition, isDelkaKind} from './delkaCatalog';
import {
  isFolderEffectivelyLocked,
  isFolderEffectivelyVisible,
  isGroupEffectivelyLocked,
  isGroupEffectivelyVisible,
  isObjectEffectivelyLocked,
  isObjectEffectivelyVisible,
} from './hierarchyMath';
import {getLightDefinition, isLightKind} from './lightCatalog';
import {getPrimitiveDefinition} from './primitiveCatalog';
import {isTextKind, TEXT_3D_DEFINITION} from './textCatalog';

export interface OutlinerTreeItem {
  key: string;
  nodeType: 'folder' | 'group' | 'object';
  nodeId: string;
  name: string;
  subtitle: string;
  depth: number;
  kind?: SceneObjectKind;
  swatchHex?: string;
  effectiveVisible: boolean;
  effectiveLocked: boolean;
  ownVisible: boolean;
  ownLocked: boolean;
  collapsed?: boolean;
  hasChildren?: boolean;
  currentFolderId?: string | null;
  currentGroupId?: string | null;
}

function getObjectSubtitle(obj: SceneObjectRecord, effectiveVisible: boolean, effectiveLocked: boolean): string {
  const baseLabel = isLightKind(obj.kind)
    ? getLightDefinition(obj.kind).label
    : isDelkaKind(obj.kind)
      ? getDelkaDefinition(obj.kind).label
      : isTextKind(obj.kind)
        ? TEXT_3D_DEFINITION.label
        : getPrimitiveDefinition(obj.kind as PrimitiveKind).label;
  const flags: string[] = [];
  if (obj.mirrorEnabled) flags.push('Espejo');
  if (!effectiveVisible) flags.push('Oculto');
  if (effectiveLocked) flags.push('Bloqueado');
  return flags.length > 0 ? `${baseLabel} · ${flags.join(' · ')}` : baseLabel;
}

export function buildOutlinerRows(
  objects: SceneObjectRecord[],
  folders: SceneFolderRecord[],
  groups: SceneGroupRecord[]
): OutlinerTreeItem[] {
  const rows: OutlinerTreeItem[] = [];

  const pushObjectRow = (obj: SceneObjectRecord, depth: number) => {
    const effVis = isObjectEffectivelyVisible(obj, folders, groups);
    const effLock = isObjectEffectivelyLocked(obj, folders, groups);
    rows.push({
      key: `object:${obj.id}`,
      nodeType: 'object',
      nodeId: obj.id,
      name: obj.name,
      subtitle: getObjectSubtitle(obj, effVis, effLock),
      depth,
      kind: obj.kind,
      swatchHex: isDelkaKind(obj.kind) ? undefined : obj.color,
      effectiveVisible: effVis,
      effectiveLocked: effLock,
      ownVisible: obj.visible !== false,
      ownLocked: Boolean(obj.locked),
      currentFolderId: obj.folderId ?? null,
      currentGroupId: obj.groupId ?? null,
    });
  };

  const pushGroupRow = (grp: SceneGroupRecord, depth: number) => {
    const children = objects.filter((o) => o.groupId === grp.id);
    const effVis = isGroupEffectivelyVisible(grp, folders);
    const effLock = isGroupEffectivelyLocked(grp, folders);
    const countText = `${children.length} ${children.length === 1 ? 'pieza' : 'piezas'}`;
    const flags = [countText];
    if (!effVis) flags.push('Oculto');
    if (effLock) flags.push('Bloqueado');

    rows.push({
      key: `group:${grp.id}`,
      nodeType: 'group',
      nodeId: grp.id,
      name: grp.name,
      subtitle: `Grupo · ${flags.join(' · ')}`,
      depth,
      effectiveVisible: effVis,
      effectiveLocked: effLock,
      ownVisible: grp.visible !== false,
      ownLocked: Boolean(grp.locked),
      collapsed: Boolean(grp.collapsed),
      hasChildren: children.length > 0,
      currentFolderId: grp.folderId ?? null,
      currentGroupId: null,
    });
    if (!grp.collapsed) {
      for (const child of children) {
        pushObjectRow(child, depth + 1);
      }
    }
  };

  const pushFolderContents = (parentFolderId: string | null, depth: number, visited: Set<string>) => {
    const childFolders = folders.filter((f) => (f.parentFolderId ?? null) === parentFolderId);
    for (const folder of childFolders) {
      if (visited.has(folder.id)) continue;
      visited.add(folder.id);
      const subFolders = folders.filter((f) => f.parentFolderId === folder.id);
      const subGroups = groups.filter((g) => g.folderId === folder.id);
      const subObjects = objects.filter((o) => !o.groupId && o.folderId === folder.id);
      const childTotal = subFolders.length + subGroups.length + subObjects.length;
      const effVis = isFolderEffectivelyVisible(folder, folders);
      const effLock = isFolderEffectivelyLocked(folder, folders);
      const parts = [`${childTotal} ${childTotal === 1 ? 'elemento' : 'elementos'}`];
      if (!effVis) parts.push('Oculta');
      if (effLock) parts.push('Bloqueada');

      rows.push({
        key: `folder:${folder.id}`,
        nodeType: 'folder',
        nodeId: folder.id,
        name: folder.name,
        subtitle: `Carpeta · ${parts.join(' · ')}`,
        depth,
        effectiveVisible: effVis,
        effectiveLocked: effLock,
        ownVisible: folder.visible !== false,
        ownLocked: Boolean(folder.locked),
        collapsed: Boolean(folder.collapsed),
        hasChildren: childTotal > 0,
        currentFolderId: folder.parentFolderId ?? null,
        currentGroupId: null,
      });

      if (!folder.collapsed) {
        pushFolderContents(folder.id, depth + 1, visited);
      }
    }

    const levelGroups = groups.filter((g) => (g.folderId ?? null) === parentFolderId);
    for (const grp of levelGroups) {
      pushGroupRow(grp, depth);
    }

    const levelObjects = objects.filter((o) => !o.groupId && (o.folderId ?? null) === parentFolderId);
    for (const obj of levelObjects) {
      pushObjectRow(obj, depth);
    }
  };

  pushFolderContents(null, 0, new Set<string>());
  return rows;
}
