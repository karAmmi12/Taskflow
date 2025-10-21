const PageWrapper = ({ children, className = "" }) => {
  return (
    <div className={`min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white ${className}`}>
      {children}
    </div>
  );
};

export default PageWrapper;