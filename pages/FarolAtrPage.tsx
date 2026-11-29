import React from 'react';

const FarolAtrPage: React.FC = () => {
  return (
    <div className="flex flex-col flex-1 w-full h-full bg-[#0c120f]">
      <iframe
        src="/farol-atr/index.html"
        title="Farol ATR"
        className="w-full h-full flex-1 border-0 bg-[#0c120f]"
        allow="fullscreen; clipboard-read; clipboard-write"
      />
    </div>
  );
};

export default FarolAtrPage;
