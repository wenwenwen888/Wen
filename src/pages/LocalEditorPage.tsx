import peopleDb from '../../data/people/people.json';
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileEdit,
  MapPin,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { RegionClusterMap } from '../components/RegionClusterMap';
import { GUANGDONG_21_CITIES, GUANGDONG_CITY_SLUG_MAP, getVillageCity } from '../utils/region';
import type { ImageKind, SourceGrade, VerificationStatus, Village } from '../types/wen';

const QINGYUAN_DISTRICTS = [
  '清城区',
  '清新区',
  '英德市',
  '佛冈县',
  '阳山县',
  '连州市',
  '连山壮族瑶族自治县',
  '连南瑶族自治县',
];

function createEmptyVillage(defaultCity = '清远市', defaultDistrict = '清城区'): Village {
  const suffix = crypto.randomUUID().slice(0, 8);
  const citySlug = GUANGDONG_CITY_SLUG_MAP[defaultCity] || 'gd';
  const dist = defaultCity === '清远市' ? defaultDistrict : defaultDistrict || '';
  return {
    id: `gd-${citySlug}-custom-${suffix}`,
    name: '',
    aliases: [],
    regionPath: ['广东省', defaultCity, dist, '', ''],
    city: defaultCity,
    district: dist,
    town: '',
    coordinates: {
      lng: 0,
      lat: 0,
      precision: 'town',
      note: '在下方离线地图点击可自动拾取坐标',
    },
    clusterGroup: '待考',
    dialectGroup: '待考',
    settlementType: '待考',
    tags: [`${defaultCity.replace(/市$/, '')}温氏`],
    summary: '',
    introduction: '',
    ancestralHall: {
      hallName: '待考',
      shrineName: '',
      locationNote: '',
      description: '',
    },
    lineage: {
      founder: '',
      generationNumber: null,
      generationBase: '',
      branchId: '',
      branchName: '待考',
      generationPoem: [],
      generationPoemNote: '',
    },
    migrations: {
      from: [],
      to: [],
    },
    timeline: [],
    images: [],
    newsAndSources: [
      {
        title: '宗亲/本地调研补充记录',
        publisher: '本地录入',
        date: new Date().toISOString().slice(0, 10),
        summary: '',
        grade: 'C',
      },
    ],
    auditGroup: '广东全域 · P2收录',
    findings: [
      {
        item: '本地调研录入',
        source: '本地录入',
        status: '待核',
        detail: '通过本地可视化表单补充录入，待后续核对谱牒或实景。',
      },
    ],
    verificationStatus: 'clue',
    updatedAt: new Date().toISOString().slice(0, 10),
  };
}

export const LocalEditorPage: React.FC = () => {
  const { rawVillages, lineageData, isLocalEditable, saveVillageLocal, deleteVillageLocal } =
    useApp();
  const villages = useMemo(() => rawVillages.filter(v => v.regionPath[0] === '广东省'), [rawVillages]);
  const [searchParams, setSearchParams] = useSearchParams();

  const initialId = searchParams.get('id');
  const initialCity = searchParams.get('city') || '清远市';
  const initialDistrict =
    searchParams.get('district') || (initialCity === '清远市' ? '清城区' : '');

  const [selectedId, setSelectedId] = useState<string>(initialId || villages[0]?.id || 'NEW');
  const [form, setForm] = useState<Village>(() => {
    if (initialId) {
      const found = villages.find((v) => v.id === initialId);
      if (found) return structuredClone(found);
    }
    if (searchParams.get('city') || searchParams.get('district')) {
      return createEmptyVillage(initialCity, initialDistrict);
    }
    return villages[0] ? structuredClone(villages[0]) : createEmptyVillage(initialCity, initialDistrict);
  });

  const [aliasesInput, setAliasesInput] = useState((form.aliases || []).join('、'));
  const [tagsInput, setTagsInput] = useState((form.tags || []).join('、'));
  const [poemInput, setPoemInput] = useState((form.lineage.generationPoem || []).join(''));
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const syncAuxiliaryInputs = (v: Village) => {
    setAliasesInput((v.aliases || []).join('、'));
    setTagsInput((v.tags || []).join('、'));
    setPoemInput((v.lineage.generationPoem || []).join(''));
  };

  useEffect(() => {
    if (initialId) {
      const found = villages.find((v) => v.id === initialId);
      if (found) {
        setSelectedId(found.id);
        const cloned = structuredClone(found);
        setForm(cloned);
        syncAuxiliaryInputs(cloned);
      }
    }
  }, [initialId, villages]);

  const handleSelectExisting = (v: Village) => {
    setSelectedId(v.id);
    const cloned = structuredClone(v);
    setForm(cloned);
    syncAuxiliaryInputs(cloned);
    setStatusMessage(null);
    setSearchParams({ id: v.id }, { replace: true });
  };

  const handleStartNew = () => {
    const currentCity = getVillageCity(form);
    const fresh = createEmptyVillage(
      currentCity,
      currentCity === '清远市' ? form.district || '清城区' : ''
    );
    setSelectedId('NEW');
    setForm(fresh);
    syncAuxiliaryInputs(fresh);
    setStatusMessage(null);
    setSearchParams({}, { replace: true });
  };

  const [uploading,setUploading] = useState(false);
  const attachPhoto = async (file:File, index:number) => {
    const record = form.images[index];
    const preview = URL.createObjectURL(file);
    setUploading(true);
    try {
      if(file.size > 8*1024*1024) throw Error('图片不得超过 8 MB');
      const img = new Image();
      img.src=preview;
      await img.decode();
      const res=await fetch('/api/local-data/photo',{method:'POST',body:file});
      const result=await res.json();
      if(!result.ok) throw Error(result.error);
      setForm(prev=>prev.images[index]!==record ? prev : {...prev, images:prev.images.map((x,i)=>i===index?
        {...x,url:result.url,kind:x.kind.startsWith('ai_')?'public_photo':x.kind}:x)});
      setStatusMessage({type:'success',text:'图片已存入本地，请填写说明与来源后保存村档。'});
    } catch(e) {
      setStatusMessage({type:'error',text:e instanceof Error?e.message:'无法读取图片'});
    } finally {
      URL.revokeObjectURL(preview);
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    if (uploading) return;
    if (form.images.some(img=>img.url.startsWith('/images/archive/') && (!img.source.trim() || !img.caption.trim()))) {
      setStatusMessage({type:'error',text:'请为上传的图片补充说明和出处。'});
      return;
    }
    if (!form.name.trim() || !form.district.trim() || !form.town.trim()) {
      setStatusMessage({ type: 'error', text: '请至少填写“村落名称”、“区/县”和“所在镇/街道”。' });
      return;
    }

    const { lng, lat } = form.coordinates;
    if (!(lng > 109 && lng < 118 && lat > 20 && lat < 26)) {
      setStatusMessage({ type: 'error', text: '请在广东地图选点或填写有效的广东经纬度坐标，并核对精度。' });
      return;
    }
    if (form.migrations.to.some(m=>m.graphLabel!==undefined && (!m.graphLabel.trim() || !m.detail.trim() || !m.villageId))) {
      setStatusMessage({type:'error',text:'请选择迁出目标，补齐图谱标签和迁徙依据。'});
      return;
    }
    if (form.findings?.some(f => ![f.item,f.detail,f.source,f.status].every(s=>s.trim()))) {
      setStatusMessage({type:'error',text:'请完整填写考证事项、内容、来源和核实状态。'});
      return;
    }
    const aliases = aliasesInput
      .split(/[、,，\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const tags = tagsInput
      .split(/[、,，\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const generationPoem = poemInput
      .replace(/[\s，。、,.;；]+/g, '')
      .split('')
      .filter(Boolean);

    const matchedBranch = lineageData.branches.find((b) => b.id === form.lineage.branchId);
    const activeCity = getVillageCity(form);
    const finalVillage: Village = {
      ...form,
      id: form.id.trim() || `gd-custom-${Date.now().toString(36)}`,
      name: form.name.trim(),
      city: activeCity,
      district: form.district.trim(),
      town: form.town.trim(),
      aliases,
      tags,
      clusterGroup: matchedBranch ? matchedBranch.name : form.clusterGroup,
      regionPath: [
        form.regionPath[0] || '广东省',
        activeCity,
        form.district.trim(),
        villages.find(v=>v.id===form.id && v.town===form.town && v.district===form.district)?.regionPath[3] || form.town.trim(),
        form.regionPath[4]?.trim() || form.name.trim(),
      ],
      lineage: {
        ...form.lineage,
        branchName: matchedBranch ? matchedBranch.name : form.lineage.branchName,
        generationPoem,
      },
      updatedAt: new Date().toISOString().slice(0, 10),
    };

    setSaving(true);
    const result = await saveVillageLocal(finalVillage);
    setSaving(false);

    if (result.ok) {
      setSelectedId(finalVillage.id);
      setForm(finalVillage);
      setStatusMessage({
        type: 'success',
        text: `已保存「${finalVillage.name}」→ ${result.file || '本地 JSON 文件'}`,
      });
    } else {
      setStatusMessage({ type: 'error', text: result.error || '保存失败，请检查输入。' });
    }
  };

  const handleDelete = async () => {
    if (selectedId === 'NEW') return;
    if (!window.confirm(`确定要删除村落「${form.name}」吗？此操作将直接修改本地 JSON 文件。`)) {
      return;
    }
    const result = await deleteVillageLocal(form.id);
    if (result.ok) {
      setStatusMessage({ type: 'success', text: `已删除「${form.name}」。` });
      handleStartNew();
    } else {
      setStatusMessage({ type: 'error', text: result.error || '删除失败' });
    }
  };

  const downloadJson = (payload: unknown, filename: string) => {
    const blob = new Blob([JSON.stringify(payload, null, 2) + '\n'], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const groupedByCity = useMemo(() => {
    const map: Record<string, Village[]> = {};
    for (const c of GUANGDONG_21_CITIES) map[c] = [];
    for (const v of villages) {
      const c = getVillageCity(v);
      if (!map[c]) map[c] = [];
      map[c].push(v);
    }
    return map;
  }, [villages]);

  const currentFormCity = getVillageCity(form);

  if (!isLocalEditable) return <p className="p-6">当前为只读预览。请在本机开发服务通过 localhost 打开编辑器。</p>;
  return (
    <div className="pb-10">
      {/* 下滑吸顶：本地录入与编辑操作标题栏 */}
      <div className="sticky-subbar">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <FileEdit className="h-4 w-4 shrink-0 text-accent" />
            <div className="truncate text-xs sm:text-sm">
              <span className="font-serif font-bold text-ink">
                {selectedId === 'NEW' ? '新建广东村落档案' : `编辑：${form.name || '未命名'}`}
              </span>
              <span className="ml-1.5 hidden text-xs text-ink-muted sm:inline">
                （{currentFormCity} · {form.district || '待填区县'}）
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={handleStartNew}
              className="inline-flex items-center gap-1 rounded-lg border border-borderc bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink hover:border-accent"
            >
              <Plus className="h-3.5 w-3.5 text-accent" />
              <span>新增</span>
            </button>
            <button
              type="button"
              onClick={() => downloadJson({villages, family: peopleDb, graph: lineageData}, 'qingyuan-wen-archive-backup.json')}
              className="hidden items-center gap-1 rounded-lg border border-borderc bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink hover:border-accent sm:inline-flex"
            >
              <Download className="h-3.5 w-3.5 text-accent" />
              <span>备份全库</span>
            </button>
            <button
              type="submit"
              form="village-editor-form"
              disabled={saving}
              className="wen-seal-cta inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium text-white transition disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? '保存中...' : '保存'}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-3 pt-5 sm:px-6 sm:pt-7">
        <div className="wen-hero-atmosphere mb-4 rounded-2xl border border-borderc p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-serif text-xl font-bold tracking-wide text-ink sm:text-3xl">
              本地温姓村落数据录入与编辑表单
            </h1>
            <span
              className="han-stamp han-stamp-square han-stamp-sm hidden sm:inline-grid"
              aria-hidden="true"
            >
              编修
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2" aria-hidden="true">
            <span className="h-[2px] w-10 bg-accent" />
            <span className="h-[1px] w-20 bg-borderc" />
          </div>
          <p className="mt-2 text-xs text-ink-muted sm:text-sm">
            保存后会更新本机村落文件。修改前可先导出全库备份。
          </p>
        </div>

        {/* 移动端专用紧凑村落切换器（避免手机端出现超长嵌套侧边栏） */}
        <div className="exhibit-card mt-4 rounded-xl p-3.5 lg:hidden">
          <label className="mb-1.5 block text-xs font-semibold text-ink">
            切换要编辑的已收录村落（共 {villages.length} 处）
          </label>
          <select
            value={selectedId}
            onChange={(e) => {
              if (e.target.value === 'NEW') {
                handleStartNew();
                return;
              }
              const target = villages.find((v) => v.id === e.target.value);
              if (target) handleSelectExisting(target);
            }}
            className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
          >
            <option value="NEW">+ 新建一条广东村落档案</option>
            {GUANGDONG_21_CITIES.map((city) => {
              const items = groupedByCity[city] || [];
              if (items.length === 0) return null;
              return (
                <optgroup key={city} label={`${city}（${items.length}）`}>
                  {items.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} · {v.district} · {v.town}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>
        </div>

      {statusMessage && (
        <div
          className={`mt-4 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            statusMessage.type === 'success'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-red-300 bg-red-50 text-red-900'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMessage.text}</span>
          {statusMessage.type === 'success' && selectedId !== 'NEW' && (
            <Link
              to={`/villages/${form.id}`}
              className="ml-auto inline-flex items-center gap-1 font-semibold underline"
            >
              <span>查看详情页</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      )}

      <div className="mt-5 grid gap-6 sm:mt-6 lg:grid-cols-12">
        {/* 桌面端左侧村落切换列表 */}
        <aside className="exhibit-card hidden max-h-[820px] overflow-y-auto overscroll-contain rounded-2xl p-4 lg:col-span-3 lg:block">
          <div className="mb-3 flex items-center justify-between text-xs font-semibold text-ink">
            <span>已收录村落（{villages.length}）</span>
            <span className="text-ink-muted">点击编辑</span>
          </div>
          <div className="space-y-4">
            {GUANGDONG_21_CITIES.filter((city) => (groupedByCity[city] || []).length > 0).map((city) => {
              const items = groupedByCity[city] || [];
              return (
                <div key={city}>
                  <div className="mb-1.5 flex items-center justify-between text-2xs font-semibold text-accent-secondary">
                    <span>{city}</span>
                    <span>{items.length}</span>
                  </div>
                  <div className="space-y-1">
                    {items.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => handleSelectExisting(v)}
                        className={`w-full rounded-lg px-2.5 py-2 text-left text-xs transition ${
                          selectedId === v.id
                            ? 'bg-accent font-semibold text-white'
                            : 'bg-canvas text-ink hover:bg-surface-muted'
                        }`}
                      >
                        <div className="truncate">{v.name}</div>
                        <div
                          className={`text-2xs ${selectedId === v.id ? 'text-white/80' : 'text-ink-muted'}`}
                        >
                          {v.district} · {v.town}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* 右侧可视化结构化表单 */}
        <form id="village-editor-form" onSubmit={handleSave} className="space-y-6 lg:col-span-9">
          {/* 区块 1：基本信息与行政区划 */}
          <div className="exhibit-card rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderc pb-3">
              <h2 className="font-serif text-lg font-bold text-ink">
                1. 基础名片与五级行政区划
              </h2>
              <span className="font-mono text-xs text-ink-muted">ID: {form.id}</span>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-ink">村落名称 *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="如：井头寮村"
                  className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink">所属地级市（广东 21 市） *</label>
                <select
                  value={currentFormCity}
                  onChange={(e) => {
                    const nextCity = e.target.value;
                    const nextDist = nextCity === '清远市' ? '清城区' : '';
                    const nextPath = [...form.regionPath];
                    nextPath[0] = '广东省';
                    nextPath[1] = nextCity;
                    nextPath[2] = nextDist;
                    setForm({ ...form, city: nextCity, district: nextDist, regionPath: nextPath });
                  }}
                  className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  {GUANGDONG_21_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink">
                  区 / 县 / 县级市 *
                </label>
                {currentFormCity === '清远市' ? (
                  <select
                    value={form.district}
                    onChange={(e) => setForm({ ...form, district: e.target.value })}
                    className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                  >
                    {QINGYUAN_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    required
                    value={form.district}
                    onChange={(e) => setForm({ ...form, district: e.target.value })}
                    placeholder="如：梅县区 / 顺德区 / 揭西县"
                    className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink">镇 / 街道 *</label>
                <input
                  required
                  value={form.town}
                  onChange={(e) => setForm({ ...form, town: e.target.value })}
                  placeholder="如：龙塘镇"
                  className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink">
                  具体行政村 / 自然村全称
                </label>
                <input
                  value={form.regionPath[4] || ''}
                  onChange={(e) => {
                    const nextPath = [...form.regionPath];
                    nextPath[4] = e.target.value;
                    setForm({ ...form, regionPath: nextPath });
                  }}
                  placeholder="如：定安村委会 · 井头寮村"
                  className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink">民系 / 方言归属</label>
                <select
                  value={form.dialectGroup}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      dialectGroup: e.target.value as Village['dialectGroup'],
                    })
                  }
                  className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  <option value="客家民系">客家民系</option>
                  <option value="广府民系">广府民系</option>
                  <option value="潮汕民系">潮汕民系</option>
                  <option value="广府与客家交融">广府与客家交融</option>
                  <option value="潮汕与客家交融">潮汕与客家交融</option>
                  <option value="待考">待考</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink">资料核验状态</label>
                <select
                  value={form.verificationStatus}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      verificationStatus: e.target.value as VerificationStatus,
                    })
                  }
                  className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  <option value="verified">已核实（志书/权威公开）</option>
                  <option value="partial">已收录 · 部分世系待补</option>
                  <option value="clue">地方线索 · 待进一步考证</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink">
                  别名 / 俗称（顿号分隔）
                </label>
                <input
                  value={aliasesInput}
                  onChange={(e) => setAliasesInput(e.target.value)}
                  placeholder="如：定安井头寮、井头寮自然村"
                  className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-ink">
                  特征标签（顿号分隔）
                </label>
                <input
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="如：有宗祠、传统村落、龙塘镇"
                  className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-ink">一句话摘要</label>
                <input
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  placeholder="简要概括该村落的位置与温氏渊源..."
                  className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-ink">村落详细介绍</label>
                <textarea
                  rows={4}
                  value={form.introduction}
                  onChange={(e) => setForm({ ...form, introduction: e.target.value })}
                  placeholder="介绍村落的地理环境、建村历史、宗祠建筑、民俗习惯等..."
                  className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* 区块 2：离线地图坐标拾取 */}
          <div className="exhibit-card rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderc pb-3">
              <h2 className="flex items-center gap-1.5 font-serif text-lg font-bold text-ink">
                <MapPin className="h-4 w-4 text-accent" />
                <span>2. 地图位置标注（直接点击{currentFormCity === '清远市' ? '清远' : '广东'}地图拾取坐标）</span>
              </h2>
              <span className="text-xs text-ink-muted">
                <select aria-label="坐标精度" value={form.coordinates.precision} onChange={e => setForm({...form, coordinates: {...form.coordinates, precision: e.target.value as Village['coordinates']['precision']}})}>
                  <option value="town">镇街近似</option><option value="county">区县近似</option><option value="exact">已核实精确坐标</option>
                </select>
              </span>
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink">经度 (lng)</label>
                  <input
                    type="number"
                    step="any"
                    value={form.coordinates.lng}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        coordinates: { ...form.coordinates, lng: Number(e.target.value) },
                      })
                    }
                    className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink">纬度 (lat)</label>
                  <input
                    type="number"
                    step="any"
                    value={form.coordinates.lat}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        coordinates: { ...form.coordinates, lat: Number(e.target.value) },
                      })
                    }
                    className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink">坐标说明</label>
                  <input
                    value={form.coordinates.note || ''}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        coordinates: { ...form.coordinates, note: e.target.value },
                      })
                    }
                    placeholder="如：龙塘镇定安村口实测坐标"
                    className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink"
                  />
                </div>
              </div>
              <div className="overflow-hidden rounded-xl border border-borderc bg-canvas lg:col-span-8">
                <RegionClusterMap
                  mapScope={currentFormCity === '清远市' ? 'qingyuan' : 'guangdong'}
                  villages={villages}
                  branches={lineageData.branches}
                  compact
                  height={280}
                  pickCoordinateMode
                  pickedCoordinate={{ lng: form.coordinates.lng, lat: form.coordinates.lat }}
                  onPickCoordinate={(coord) =>
                    setForm((prev) => ({
                      ...prev,
                      coordinates: { ...prev.coordinates, lng: coord.lng, lat: coord.lat },
                    }))
                  }
                />
              </div>
            </div>
          </div>

          {/* 区块 3：世系、迁徙与字辈 */}
          <div className="exhibit-card rounded-2xl p-6">
            <h2 className="border-b border-borderc pb-3 font-serif text-lg font-bold text-ink">
              3. 祖辈世系、宗祠与辈分排序
            </h2>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-ink">所属温氏支脉</label>
                <select
                  value={form.lineage.branchId}
                  onChange={(e) => {
                    const br = lineageData.branches.find((b) => b.id === e.target.value);
                    setForm({
                      ...form,
                      clusterGroup: br ? br.name : '待考',
                      lineage: {
                        ...form.lineage,
                        branchId: e.target.value,
                        branchName: br ? br.name : '待考',
                      },
                    });
                  }}
                  className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink"
                >
                  <option value="">支脉待考</option>
                  {lineageData.branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink">堂号</label>
                <input
                  value={form.ancestralHall.hallName}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      ancestralHall: { ...form.ancestralHall, hallName: e.target.value },
                    })
                  }
                  placeholder="如：太原堂"
                  className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink">宗祠名称</label>
                <input
                  value={form.ancestralHall.shrineName || ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      ancestralHall: { ...form.ancestralHall, shrineName: e.target.value },
                    })
                  }
                  placeholder="如：回龙村温氏宗祠"
                  className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink">开基始祖 / 始迁祖</label>
                <input
                  value={form.lineage.founder}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      lineage: { ...form.lineage, founder: e.target.value },
                    })
                  }
                  placeholder="如：温瑀公 / 温奇峰"
                  className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink">
                  隶属第几世（数字，不详可留空）
                </label>
                <input
                  type="number"
                  value={form.lineage.generationNumber ?? ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      lineage: {
                        ...form.lineage,
                        generationNumber: e.target.value ? Number(e.target.value) : null,
                      },
                    })
                  }
                  placeholder="如：8"
                  className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink">
                  世次起算基准祖（重要）
                </label>
                <input
                  value={form.lineage.generationBase || ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      lineage: { ...form.lineage, generationBase: e.target.value },
                    })
                  }
                  placeholder="如：以温九郎公为一世起算"
                  className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink"
                />
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-ink">
                  辈分排序 / 字辈诗（直接输入汉字，自动逐字拆分）
                </label>
                <input
                  value={poemInput}
                  onChange={(e) => setPoemInput(e.target.value)}
                  placeholder="如：科缉清远长安邦定国会明亮日月新时照五方"
                  className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink"
                />
              </div>
              <label className="block text-xs font-medium text-ink">
                首字世次（原谱未注明时留空）
                <input
                  type="number" min={1} step={1}
                  value={form.lineage.poemStartGeneration ?? ''}
                  onChange={(e) => setForm({
                    ...form,
                    lineage: { ...form.lineage, poemStartGeneration: e.target.validity.valid && e.target.value ? e.target.valueAsNumber : undefined },
                  })}
                  className="mt-1 w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink"
                />
              </label>
              <div>
                <label className="mb-1 block text-xs font-medium text-ink">字辈说明</label>
                <input
                  value={form.lineage.generationPoemNote || ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      lineage: { ...form.lineage, generationPoemNote: e.target.value },
                    })
                  }
                  placeholder="注明字辈来源或当前在世大致辈分范围..."
                  className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink"
                />
              </div>
            </div>
          </div>

          <section className="exhibit-card space-y-4 rounded-2xl p-5">
            <h2 className="font-serif text-xl font-bold">逐项考证</h2>
            {form.findings?.map((finding,i)=><div key={i} className="grid gap-3 border-t border-borderc pt-3 sm:grid-cols-2">
              {(['item','detail','source','status','url'] as const).map((key,index)=><label key={key}>
                {['事项','考证内容','出处或谱页','核实状态','来源网址（选填）'][index]}
                <textarea required={key!=='url'} rows={key==='detail'?3:2} className="w-full rounded-lg border border-borderc bg-canvas p-2 text-sm" value={finding[key]||''}
                  onChange={e=>setForm({...form,findings:form.findings?.map((f,n)=>n===i?{...f,[key]:e.target.value}:f)})}/>
              </label>)}
              <button type="button" onClick={()=>setForm({...form,findings:form.findings?.filter((_,n)=>n!==i)})}>移除此项</button>
            </div>)}
            <button type="button" className="text-accent underline" onClick={()=>setForm({...form,findings:[...(form.findings||[]),{item:'',detail:'',source:'',status:'待核'}]})}>＋ 新增考证记录</button>
          </section>
          <section className="exhibit-card space-y-3 rounded-2xl p-5">
            <h2 className="font-serif text-xl font-bold">村际迁出连线</h2>
            <p className="text-sm text-ink-muted">只登记有依据的迁出关系。保存后生成图谱箭头与对方村档迁入记录。原有独立记载会保留。</p>
            {form.migrations.to.map((m,i)=>{
              if(m.graphLabel===undefined) return null;
              const update=(values:Partial<typeof m>)=>setForm({...form,migrations:{...form.migrations,
                to:form.migrations.to.map((x,n)=>i===n?{...x,...values}:x)}});
              return <div key={i} className="grid gap-3 border-t border-borderc pt-3 sm:grid-cols-2">
                <select className="rounded-lg border border-borderc bg-canvas p-2" aria-label="迁入村" required value={m.villageId||''}
                  onChange={e=>update({villageId:e.target.value,place:villages.find(v=>v.id===e.target.value)?.name||''})}>
                  <option value="">选择迁入村</option>
                  {villages.filter(v=>v.id!==form.id).map(v=><option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
                {(['graphLabel','dynastyOrPeriod','detail'] as const).map((k,n)=><label key={k}>{['图谱标签','年代','迁徙依据及来源'][n]}
                  <textarea className="w-full rounded-lg border border-borderc bg-canvas p-2" value={m[k]||''} onChange={e=>update({[k]:e.target.value})}/></label>)}
                <button type="button" onClick={()=>setForm({...form,migrations:{...form.migrations,to:form.migrations.to.filter((_,n)=>i!==n)}})}>移除连线</button>
              </div>
            })}
            <button type="button" className="text-accent underline" onClick={()=>setForm({...form,migrations:{...form.migrations,
              to:[...form.migrations.to,{place:'',graphLabel:'分迁待核',detail:''}]}})}>＋ 添加迁出关系</button>
          </section>
          {/* 区块 4：历史时间轴、图片与新闻来源 */}
          <div className="exhibit-card rounded-2xl p-6">
            <div className="flex items-center justify-between border-b border-borderc pb-3">
              <h2 className="font-serif text-lg font-bold text-ink">4. 历史进程、图片与新闻来源</h2>
            </div>

            {/* 历史时间轴 */}
            <div className="mt-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-ink">历史进程节点</h3>
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      timeline: [...form.timeline, { period: '', title: '', detail: '' }],
                    })
                  }
                  className="text-xs font-medium text-accent hover:underline"
                >
                  + 添加历史节点
                </button>
              </div>
              <div className="mt-2 space-y-2.5">
                {form.timeline.map((ev, idx) => (
                  <div
                    key={idx}
                    className="grid gap-2 rounded-xl border border-borderc bg-canvas p-3 sm:grid-cols-12"
                  >
                    <input
                      value={ev.period}
                      onChange={(e) => {
                        const next = [...form.timeline];
                        next[idx] = { ...next[idx], period: e.target.value };
                        setForm({ ...form, timeline: next });
                      }}
                      placeholder="年代（如清末）"
                      className="rounded border border-borderc bg-surface px-2.5 py-1.5 text-xs sm:col-span-3"
                    />
                    <input
                      value={ev.title}
                      onChange={(e) => {
                        const next = [...form.timeline];
                        next[idx] = { ...next[idx], title: e.target.value };
                        setForm({ ...form, timeline: next });
                      }}
                      placeholder="事件标题"
                      className="rounded border border-borderc bg-surface px-2.5 py-1.5 text-xs sm:col-span-4"
                    />
                    <input
                      value={ev.detail}
                      onChange={(e) => {
                        const next = [...form.timeline];
                        next[idx] = { ...next[idx], detail: e.target.value };
                        setForm({ ...form, timeline: next });
                      }}
                      placeholder="详细说明"
                      className="rounded border border-borderc bg-surface px-2.5 py-1.5 text-xs sm:col-span-4"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          timeline: form.timeline.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-xs text-red-600 hover:underline sm:col-span-1"
                    >
                      删除
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 村落图片 */}
            <div className="mt-5 border-t border-borderc pt-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-ink">公开图片 / 实景照片</h3>
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      images: [
                        ...form.images,
                        { url: '', caption: '', kind: 'public_photo', source: '' },
                      ],
                    })
                  }
                  className="text-xs font-medium text-accent hover:underline"
                >
                  + 添加图片
                </button>
              </div>
              <div className="mt-2 space-y-2.5">
                <p className="text-xs text-ink-muted">单张不超过 8 MB。上传即存入公开图片目录，移除记录不会删除文件。请先遮盖隐私并清除定位信息。</p>
                {form.images.map((img, idx) => (
                  <div
                    key={idx}
                    className="grid gap-2 rounded-xl border border-borderc bg-canvas p-3 sm:grid-cols-12"
                  >
                    <div className="flex flex-wrap items-center gap-3 sm:col-span-12">
                      {img.url && <img src={img.url} className="h-20 w-28 rounded object-contain" alt={img.caption || '图片预览'} />}
                      <input disabled={uploading} type="file" aria-label="上传公开资料图片" className="min-w-0 max-w-full text-sm"
                        accept="image/png,image/jpeg,image/webp" onChange={e=>{
                          const file=e.target.files?.[0]; e.target.value='';
                          if(file) void attachPhoto(file,idx);
                        }}/>
                      <input placeholder="对应考证事项，如祠名、世系" value={img.subject||''} className="w-full rounded border border-borderc bg-surface p-2 text-sm"
                        onChange={e=>setForm({...form,images:form.images.map((x,i)=>i===idx?{...x,subject:e.target.value}:x)})}/>
                    </div>
                    <input
                      value={img.url}
                      onChange={(e) => {
                        const next = [...form.images];
                        next[idx] = { ...next[idx], url: e.target.value };
                        setForm({ ...form, images: next });
                      }}
                      placeholder="图片 URL 或 /images/..."
                      className="rounded border border-borderc bg-surface px-2.5 py-1.5 text-xs sm:col-span-4"
                    />
                    <input
                      value={img.caption}
                      onChange={(e) => {
                        const next = [...form.images];
                        next[idx] = { ...next[idx], caption: e.target.value };
                        setForm({ ...form, images: next });
                      }}
                      placeholder="图片说明"
                      className="rounded border border-borderc bg-surface px-2.5 py-1.5 text-xs sm:col-span-3"
                    />
                    <select
                      value={img.kind}
                      onChange={(e) => {
                        const next = [...form.images];
                        next[idx] = { ...next[idx], kind: e.target.value as ImageKind };
                        setForm({ ...form, images: next });
                      }}
                      className="rounded border border-borderc bg-surface px-2 py-1.5 text-xs sm:col-span-2"
                    >
                      <option value="public_photo">公开实景</option>
                      <option value="location_map">区位与规划图</option>
                      <option value="historical_doc">历史文献</option>
                      <option value="ai_guofeng">AI国风示意</option>
                      <option value="ai_realistic">AI写实示意</option>
                    </select>
                    <input
                      value={img.source}
                      onChange={(e) => {
                        const next = [...form.images];
                        next[idx] = { ...next[idx], source: e.target.value };
                        setForm({ ...form, images: next });
                      }}
                      placeholder="出处"
                      className="rounded border border-borderc bg-surface px-2.5 py-1.5 text-xs sm:col-span-2"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          images: form.images.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-xs text-red-600 hover:underline sm:col-span-1"
                    >
                      删除
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 新闻与文献来源 */}
            <div className="mt-5 border-t border-borderc pt-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-ink">相关新闻与参考文献（A/B/C 分级）</h3>
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      newsAndSources: [
                        ...form.newsAndSources,
                        { title: '', publisher: '', summary: '', grade: 'C', url: '' },
                      ],
                    })
                  }
                  className="text-xs font-medium text-accent hover:underline"
                >
                  + 添加资料来源
                </button>
              </div>
              <div className="mt-2 space-y-2.5">
                {form.newsAndSources.map((src, idx) => (
                  <div
                    key={idx}
                    className="grid gap-2 rounded-xl border border-borderc bg-canvas p-3 sm:grid-cols-12"
                  >
                    <input
                      value={src.title}
                      onChange={(e) => {
                        const next = [...form.newsAndSources];
                        next[idx] = { ...next[idx], title: e.target.value };
                        setForm({ ...form, newsAndSources: next });
                      }}
                      placeholder="新闻/文献标题"
                      className="rounded border border-borderc bg-surface px-2.5 py-1.5 text-xs sm:col-span-4"
                    />
                    <input
                      value={src.publisher}
                      onChange={(e) => {
                        const next = [...form.newsAndSources];
                        next[idx] = { ...next[idx], publisher: e.target.value };
                        setForm({ ...form, newsAndSources: next });
                      }}
                      placeholder="发布机构/族谱名"
                      className="rounded border border-borderc bg-surface px-2.5 py-1.5 text-xs sm:col-span-3"
                    />
                    <select
                      value={src.grade}
                      onChange={(e) => {
                        const next = [...form.newsAndSources];
                        next[idx] = { ...next[idx], grade: e.target.value as SourceGrade };
                        setForm({ ...form, newsAndSources: next });
                      }}
                      className="rounded border border-borderc bg-surface px-2 py-1.5 text-xs sm:col-span-2"
                    >
                      <option value="A">A 权威志书</option>
                      <option value="B">B 宗亲族谱</option>
                      <option value="C">C 民间线索</option>
                    </select>
                    <input
                      value={src.url || ''}
                      onChange={(e) => {
                        const next = [...form.newsAndSources];
                        next[idx] = { ...next[idx], url: e.target.value };
                        setForm({ ...form, newsAndSources: next });
                      }}
                      placeholder="原文链接（可选）"
                      className="rounded border border-borderc bg-surface px-2.5 py-1.5 text-xs sm:col-span-2"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          newsAndSources: form.newsAndSources.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-xs text-red-600 hover:underline sm:col-span-1"
                    >
                      删除
                    </button>
                    <input
                      value={src.summary}
                      onChange={(e) => {
                        const next = [...form.newsAndSources];
                        next[idx] = { ...next[idx], summary: e.target.value };
                        setForm({ ...form, newsAndSources: next });
                      }}
                      placeholder="资料内容摘要"
                      className="rounded border border-borderc bg-surface px-2.5 py-1.5 text-xs sm:col-span-12"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 底部提交操作栏 */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-borderc bg-surface p-4 shadow-sm">
            <div className="flex items-center gap-2">
              {selectedId !== 'NEW' && (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>删除此村落</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => downloadJson(form, `${form.id || 'village'}.json`)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-canvas px-3.5 py-2 text-xs font-medium text-ink hover:border-accent"
              >
                <Download className="h-3.5 w-3.5" />
                <span>导出单村 JSON</span>
              </button>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-6 py-2.5 text-sm font-medium text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>
                {saving
                  ? '正在写入本地 JSON...'
                  : '保存并回写本地 JSON 文件'}
              </span>
            </button>
          </div>
        </form>
      </div>
      </div>
    </div>
  );
};
