import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { calculatorModules } from './registry';

const SpecialCalculator = () => {
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState(calculatorModules[0].id);
  const active = calculatorModules.find((m) => m.id === selectedId) ?? calculatorModules[0];
  const ActiveComponent = active.component;

  return (
    <div className="py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* 顶部：返回 + 标题 */}
        <div className="flex items-center mb-8">
          <button
            onClick={() => navigate('/apps')}
            className="mr-4 text-gray-700 hover:text-primary transition-colors duration-200"
          >
            ← 返回
          </button>
          <h1 className="text-3xl font-bold text-gray-900">特殊计算器</h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* 左侧：计算器列表（可扩展） */}
          <aside className="lg:col-span-1">
            <nav className="space-y-2">
              {calculatorModules.map((m) => {
                const Icon = m.icon;
                const isActive = m.id === selectedId;
                return (
                  <button
                    key={m.id}
                    onClick={() => setSelectedId(m.id)}
                    className={`w-full flex items-start gap-3 p-4 rounded-lg text-left transition-colors ${
                      isActive
                        ? 'bg-primary text-white'
                        : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-200'
                    }`}
                  >
                    <Icon size={20} className={isActive ? 'text-white' : 'text-primary'} />
                    <div>
                      <div className="font-medium">{m.name}</div>
                      <div
                        className={`text-xs mt-1 ${isActive ? 'text-white/80' : 'text-gray-500'}`}
                      >
                        {m.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* 右侧：当前计算器 */}
          <section className="lg:col-span-3 bg-white rounded-lg border border-gray-200 p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-1">{active.name}</h2>
            <p className="text-sm text-gray-500 mb-6">{active.description}</p>
            <ActiveComponent />
          </section>
        </div>
      </div>
    </div>
  );
};

export default SpecialCalculator;
