import { siteConfig } from '../config/site';
import type { Module } from '../types';

export function moduleFeedbackUrl(module: Pick<Module, 'name' | 'slug' | 'version' | 'repositoryUrl'>): string | null {
  if (!siteConfig.issuesUrl) return null;
  const url = new URL(`${siteConfig.issuesUrl.replace(/\/$/, '')}/new`);
  const source = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)(?:[/?#]|$)/i.exec(module.repositoryUrl ?? '')?.[1];
  const oneLine = (value: string, max: number) => value.replace(/\s+/g, ' ').trim().slice(0, max);
  const name = oneLine(module.name, 150);
  url.searchParams.set('title', `模块反馈：${name}`);
  url.searchParams.set('body', [
    `模块：${name}`,
    `标识：${oneLine(module.slug, 120)}`,
    `版本：${oneLine(module.version, 80) || '未知'}`,
    ...(source ? [`来源：https://github.com/${source}`] : []),
    '', '请描述问题和复现步骤（勿附私人配置或含私密参数的链接）：', '',
  ].join('\n'));
  return url.toString();
}
