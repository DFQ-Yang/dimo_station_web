const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="bg-gray-50 rounded-md p-3">
    <div className="text-xs text-gray-500">{label}</div>
    <div className="text-lg font-semibold text-gray-900 mt-1 break-all">{value}</div>
  </div>
);

export default Stat;
