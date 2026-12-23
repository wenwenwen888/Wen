// 仅解释字段中的名称，不断言建筑现存、归属本村或宗支关系。
function candidate(value) {
  const text = value?.trim() || '';
  if (/待|暂无|不详|不明|未知|未见|未查|未核|未有|未定|未详|未确认|未公开|未录|未发现|存疑|疑似|推测|^无|^没有|^不设|^非/.test(text)) return '';
  return text;
}

/** @param {{shrineName?: string, hallName?: string} | null | undefined} hall */
export function hallEvidence(hall) {
  const shrine = candidate(hall?.shrineName);
  const name = candidate(hall?.hallName);
  // 地标、墓葬和堂号也可能录在祠名栏，括注中提到附近宗祠不能算作祠名。
  const title = shrine.replace(/（[^）]*）|\([^)]*\)/g, '').trim();
  const shrineName = /祠|家庙|祖堂|宗堂|祖宇|祖厅/.test(title) &&
    !/^(?:宗祠|祠堂|祖祠|家庙|祖堂|宗堂|祠)$|祠堂?村|祠堂?路|祠堂?街|祠堂?巷/.test(title)
    ? shrine : '';
  const hallTitles = name.replace(/（[^）]*）|\([^)]*\)/g, '').split(/[、/／·]/);
  const hallName = hallTitles.some(part => /[^祠祖宗\s]堂$/.test(part.trim())) ? name : '';
  return { shrineName, hallName };
}
