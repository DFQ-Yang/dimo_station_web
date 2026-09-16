import type { ComponentType } from 'react';
import { Hash, Filter } from 'lucide-react';
import CollisionCalculator from './modules/CollisionCalculator';
import BloomCalculator from './modules/BloomCalculator';

export interface CalculatorModule {
  id: string;
  name: string;
  description: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  component: ComponentType;
}

// 扩展点：新增计算器只需在此数组追加一项并创建对应模块文件即可。
export const calculatorModules: CalculatorModule[] = [
  {
    id: 'collision',
    name: '碰撞概率计算器',
    description: 'crypto.randomBytes(x) 的 hex 碰撞概率与生成数量 n 的关系',
    icon: Hash,
    component: CollisionCalculator,
  },
  {
    id: 'bloom',
    name: '布隆过滤器计算器',
    description: '根据元素数量与目标误判率计算最优位数 m 与哈希函数个数 k',
    icon: Filter,
    component: BloomCalculator,
  },
];
