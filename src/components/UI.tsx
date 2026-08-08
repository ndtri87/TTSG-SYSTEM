import React, { useState, useEffect, useRef } from 'react';
import { cn } from '../lib/utils';
import { 
  PlusCircle, 
  Search, 
  Filter, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  AlertTriangle,
  Trash2,
  ChevronRight,
  MoreVertical,
  User,
  LayoutDashboard,
  Ticket,
  Settings,
  LogOut,
  Hospital,
  X,
  ChevronDown,
  Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Common UI Components

export const Button: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline' }> = ({ children, variant = 'primary', className = '', ...props }) => {
  const variants = {
    primary: 'bg-tmmc-dark text-white hover:bg-tmmc-dark/90 active:scale-[0.98]',
    secondary: 'bg-zinc-100 text-zinc-900 hover:bg-zinc-200 active:scale-[0.98]',
    ghost: 'bg-transparent text-zinc-700 hover:bg-zinc-100 active:scale-[0.98]',
    danger: 'bg-rose-600 text-white hover:bg-rose-700 active:scale-[0.98]',
    outline: 'bg-white text-zinc-800 hover:bg-zinc-50 active:scale-[0.98]'
  };

  return (
    <button 
      className={cn("px-4 py-2.5 font-semibold transition-all duration-150 flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed text-xs tracking-tight", variants[variant], className, "rounded-none border-none")}
      {...props as any}
    >
      {children}
    </button>
  );
};

export const Card: React.FC<{ 
  children: React.ReactNode, 
  title?: string, 
  className?: string, 
  icon?: React.ReactNode, 
  actions?: React.ReactNode,
  onClick?: React.MouseEventHandler<HTMLDivElement>,
  [key: string]: any
 }> = ({ children, title, className = '', icon, actions, onClick, ...props }) => (
  <div onClick={onClick} className={cn("bg-white rounded-none border border-zinc-200/60 shadow-sm overflow-hidden transition-all duration-300", className)} {...props}>
    {title && (
      <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {icon && <div className="text-zinc-500">{icon}</div>}
          <h3 className="font-sans font-bold text-zinc-900 tracking-tight text-[15px]">{title}</h3>
        </div>
        {actions && <div>{actions}</div>}
      </div>
    )}
    <div className="p-6">
      {children}
    </div>
  </div>
);

export const Badge: React.FC<{ children: React.ReactNode, variant?: 'default' | 'success' | 'warning' | 'error' | 'info' | 'purple', className?: string }> = ({ children, variant = 'default', className = '' }) => {
  const variants = {
    default: 'bg-zinc-100 text-zinc-600 border-zinc-200',
    success: 'bg-emerald-50 text-emerald-700 border-emerald-150',
    warning: 'bg-amber-50/70 text-amber-700 border-amber-200',
    error: 'bg-rose-50 text-rose-700 border-rose-150',
    info: 'bg-sky-50 text-[#0079C4] border-sky-150',
    purple: 'bg-purple-50 text-purple-700 border-purple-150'
  };

  return (
    <span className={cn("inline-flex items-center justify-center px-2 py-0.5 rounded-none border text-[10px] font-mono tracking-tight whitespace-nowrap", variants[variant], className)}>
      {children}
    </span>
  );
};

export const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement> & { label?: string, helperText?: string }> = ({ label, helperText, className = '', ...props }) => (
  <div className="space-y-1.5 w-full">
    {label && <label className="text-[10px] font-semibold text-zinc-500 uppercase tracking-widest block font-sans">{label}</label>}
    <input 
      className={cn("w-full px-3.5 py-2.5 rounded-none border border-zinc-200 bg-white focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-all text-xs placeholder:text-zinc-400 font-medium", className)}
      {...props} 
    />
    {helperText && <p className="text-[10px] text-zinc-400 font-medium">{helperText}</p>}
  </div>
);

export const SearchableSelect: React.FC<{ 
  label?: string, 
  options: { label: string, value: string, cleanLabel?: string }[], 
  value: string, 
  onChange: (value: string) => void,
  placeholder?: string,
  disabled?: boolean,
  className?: string,
  inputClassName?: string
}> = ({ label, options, value, onChange, placeholder = "Chọn...", disabled, className, inputClassName }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  
  const selectedOption = options.find(opt => String(opt.value) === String(value));
  const currentLabel = selectedOption ? (selectedOption.cleanLabel || selectedOption.label) : (value || '');
  
  // Sync search state with currentLabel when value changes or when opening
  useEffect(() => {
    if (!isOpen) {
      setSearch(currentLabel);
    }
  }, [value, currentLabel, isOpen]);

  // Click outside listener
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearch(val);
    setIsOpen(true);
    
    // If user cleared the input search completely, treat it as selecting "empty/clear"
    if (val === '') {
      onChange('');
    }
  };

  const handleInputFocus = () => {
    setIsOpen(true);
    // When focusing, if there is a selected value, we keep its label but highlight details
    setSearch(currentLabel);
  };

  // We should filter options based on search.
  // Exception: If search exactly matches the current label, we still want to show all options
  // so the user can see other alternatives without being locked into their current selection.
  const isSearchMatchingSelected = selectedOption && (search === selectedOption.label || search === (selectedOption.cleanLabel || selectedOption.label));
  const filteredOptions = (!search || isSearchMatchingSelected)
    ? options 
    : options.filter(o => 
        o.label.toLowerCase().includes(search.toLowerCase()) || 
        (o.cleanLabel && o.cleanLabel.toLowerCase().includes(search.toLowerCase()))
      );

  return (
    <div className={cn("space-y-1 w-full relative", isOpen ? "z-50" : "z-10", className)} ref={containerRef}>
      {label && <label className="text-[10px] font-semibold text-zinc-500 uppercase tracking-widest block font-sans">{label}</label>}
      <div className="relative">
        <Input 
          value={search}
          disabled={disabled}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          placeholder={placeholder}
          className={cn("pr-16 text-ellipsis overflow-hidden whitespace-nowrap", inputClassName)} // space for both X and Chevron arrow
        />
        
        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5 z-10">
          {value && !disabled && (
            <button
               type="button"
              onClick={(e) => {
                e.stopPropagation();
                 onChange('');
                 setSearch('');
                 setIsOpen(false);
              }}
              className="text-zinc-450 hover:text-zinc-800 p-1 rounded-full hover:bg-zinc-100 transition-colors cursor-pointer"
              title="Xóa lựa chọn"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(!isOpen);
            }}
            className="text-zinc-450 hover:text-zinc-800 p-1 rounded-full hover:bg-zinc-100 transition-colors cursor-pointer"
          >
            <svg className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
        </div>
      </div>
      
      {isOpen && !disabled && (
        <div className="absolute z-50 w-full min-w-[280px] left-0 mt-1 bg-white border border-zinc-200 rounded-none shadow-xl max-h-60 overflow-auto py-1 scrollbar-thin scrollbar-thumb-zinc-200">
          {search && !options.some(o => o.label.toLowerCase() === search.toLowerCase()) && (
            <div 
              className="cursor-pointer px-4 py-2 text-xs font-bold text-zinc-900 hover:bg-zinc-50 border-b border-zinc-100 flex items-center gap-1.5"
              onClick={() => {
                onChange(search);
                setSearch(search);
                setIsOpen(false);
              }}
            >
              <PlusCircle className="w-4 h-4 shrink-0 text-zinc-700" /> SỬ DỤNG GIÁ TRỊ TỰ NHẬP: "{search}"
            </div>
          )}
          {filteredOptions.length > 0 ? (
            filteredOptions.map(o => (
              <div 
                key={o.value} 
                className={`cursor-pointer px-4 py-2 text-xs transition-colors whitespace-pre-wrap leading-relaxed ${
                  String(o.value) === String(value) 
                    ? 'bg-zinc-900 text-white font-bold' 
                    : 'text-zinc-700 hover:bg-zinc-50 font-medium'
                }`}
                onClick={() => {
                  onChange(o.value);
                  setSearch(o.cleanLabel || o.label);
                  setIsOpen(false);
                }}
              >
                {o.label}
              </div>
            ))
          ) : !search ? (
            <div className="px-4 py-2 text-[10px] text-zinc-400 font-medium text-center italic">
              Không tìm thấy kết quả
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
};

export const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement> & { 
  label?: string, 
  options: { label: string, value: string }[],
  inputClassName?: string,
  placeholder?: string
}> = ({ label, options, value, onChange, placeholder = "Chọn...", disabled, className, inputClassName }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  
  const selectedOption = options.find(opt => String(opt.value) === String(value));
  const currentLabel = selectedOption ? selectedOption.label : String(value || '');
  
  // Sync search state with currentLabel when value changes or when opening
  useEffect(() => {
    if (!isOpen) {
      setSearch(currentLabel);
    }
  }, [value, currentLabel, isOpen]);

  // Click outside listener
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearch(val);
    setIsOpen(true);
    
    if (val === '') {
      if (onChange) {
        onChange({
          target: { value: '' }
        } as React.ChangeEvent<HTMLSelectElement>);
      }
    }
  };

  const handleInputFocus = () => {
    setIsOpen(true);
    setSearch(currentLabel);
  };

  const handleSelectOption = (val: string) => {
    if (onChange) {
      onChange({
        target: { value: val }
      } as React.ChangeEvent<HTMLSelectElement>);
    }
    setSearch(options.find(o => o.value === val)?.label || '');
    setIsOpen(false);
  };

  const isSearchMatchingSelected = search === currentLabel;
  const filteredOptions = (!search || isSearchMatchingSelected)
    ? options 
    : options.filter(o => o.label.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className={cn("space-y-1 w-full relative", isOpen ? "z-50" : "z-10", className)} ref={containerRef}>
      {label && <label className="text-[10px] font-semibold text-zinc-500 uppercase tracking-widest block font-sans">{label}</label>}
      <div className="relative w-full">
        <Input 
          value={search}
          disabled={disabled}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          placeholder={placeholder}
          className={cn("pr-12", inputClassName)}
        />
        
        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5 z-10">
          {value && !disabled && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (onChange) {
                  onChange({
                    target: { value: "" }
                  } as React.ChangeEvent<HTMLSelectElement>);
                }
                setSearch('');
                setIsOpen(false);
              }}
              className="text-zinc-450 hover:text-zinc-800 p-1 rounded-full hover:bg-zinc-100 transition-colors cursor-pointer"
              title="Xóa lựa chọn"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(!isOpen);
            }}
            className="text-zinc-450 hover:text-zinc-800 p-1 rounded-full hover:bg-zinc-100 transition-colors cursor-pointer"
          >
            <svg className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
        </div>
      </div>
      
      {isOpen && !disabled && (
        <div className="absolute z-50 w-full min-w-[245px] left-0 mt-1 bg-white border border-zinc-200 rounded-none shadow-lg max-h-60 overflow-auto py-1">
          {filteredOptions.length > 0 ? (
            filteredOptions.map(o => (
              <div 
                key={o.value} 
                className={`cursor-pointer px-4 py-2 text-xs font-medium transition-colors ${
                  String(o.value) === String(value) 
                    ? 'bg-zinc-900 text-white font-semibold' 
                    : 'text-zinc-700 hover:bg-zinc-50'
                }`}
                onClick={() => handleSelectOption(o.value)}
              >
                {o.label}
              </div>
            ))
          ) : (
            <div className="px-4 py-2 text-[10px] text-zinc-400 font-medium text-center italic">
              Không tìm thấy kết quả
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const Textarea: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string }> = ({ label, className = '', ...props }) => (
  <div className="space-y-1.5 w-full">
    {label && <label className="text-[10px] font-semibold text-zinc-500 uppercase tracking-widest block font-sans">{label}</label>}
    <textarea 
      className={cn("w-full px-3.5 py-2.5 rounded-none border border-zinc-200 bg-white focus:outline-none focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-all min-h-[100px] text-xs placeholder:text-zinc-400 font-medium", className)}
      {...props} 
    />
  </div>
);

export const Modal: React.FC<{ 
  isOpen: boolean, 
  onClose: () => void, 
  title: string, 
  children: React.ReactNode, 
  maxWidth?: string,
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | 'full'
}> = ({ isOpen, onClose, title, children, maxWidth, size }) => {
  const sizeMap = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-4xl',
    xl: 'max-w-5xl',
    '2xl': 'max-w-6xl',
    '3xl': 'max-w-7xl',
    '4xl': 'max-w-7xl',
    '5xl': 'max-w-7xl',
    full: 'max-w-full'
  };

  const resolvedMaxWidth = maxWidth || (size ? sizeMap[size] : 'max-w-lg');

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-zinc-950/40 backdrop-blur-[2px]" 
          />
          <motion.div 
            initial={{ opacity: 0, scale: 0.98, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 8 }}
            className={cn("relative bg-white rounded-none shadow-lg w-full overflow-hidden border border-zinc-200", resolvedMaxWidth)}
          >
            <div className="px-6 py-4 border-b border-zinc-150 flex items-center justify-between bg-zinc-50/50">
              <h3 className="font-sans font-bold text-sm text-zinc-900 tracking-tight leading-none">{title}</h3>
              <button onClick={onClose} className="p-1 hover:bg-zinc-100 rounded-none transition-colors group">
                <X className="w-4 h-4 text-zinc-450 group-hover:text-zinc-700" />
              </button>
            </div>
            <div className="p-6 max-h-[85vh] overflow-y-auto custom-scrollbar bg-white">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export const ConfirmModal: React.FC<{ 
  isOpen: boolean, 
  onClose: () => void, 
  onConfirm: () => void, 
  title: string, 
  message: string,
  confirmText?: string,
  cancelText?: string,
  variant?: 'danger' | 'warning' | 'primary'
}> = ({ isOpen, onClose, onConfirm, title, message, confirmText = 'Xác nhận', cancelText = 'Hủy', variant = 'danger' }) => {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidth="max-w-md">
      <div className="space-y-5">
        <div className="flex items-start gap-3">
          <div className={cn(
            "w-10 h-10 rounded-none flex items-center justify-center shrink-0 border",
            variant === 'danger' ? "bg-rose-50 text-rose-600 border-rose-100" : 
            variant === 'warning' ? "bg-amber-50 text-amber-600 border-amber-100" : "bg-zinc-50 text-zinc-900 border-zinc-200"
          )}>
            {variant === 'danger' ? <Trash2 className="w-5 h-5" /> : 
             variant === 'warning' ? <AlertTriangle className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
          </div>
          <div>
            <p className="text-zinc-600 text-xs leading-relaxed mt-1">{message}</p>
          </div>
        </div>
        <div className="flex gap-2.5 pt-2">
          <Button variant="secondary" className="flex-1" onClick={onClose}>{cancelText}</Button>
          <Button 
            variant={variant === 'danger' ? 'danger' : variant === 'warning' ? 'primary' : 'primary'} 
            className="flex-1" 
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmText}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export const SearchableMultiSelect: React.FC<{
  label?: string;
  options: { label: string; value: string; cleanLabel?: string }[];
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  inputClassName?: string;
}> = ({ label, options, value, onChange, placeholder = "Chọn...", disabled, className, inputClassName }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearch(''); // Clear search on close
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleToggleOption = (optValue: string) => {
    if (value.includes(optValue)) {
      onChange(value.filter((v) => v !== optValue));
    } else {
      onChange([...value, optValue]);
    }
  };

  const filteredOptions = !search
    ? options
    : options.filter((o) =>
        o.label.toLowerCase().includes(search.toLowerCase()) ||
        (o.cleanLabel && o.cleanLabel.toLowerCase().includes(search.toLowerCase()))
      );

  const selectedOptions = options.filter((o) => value.includes(o.value));

  return (
    <div className={cn("space-y-1 w-full relative", isOpen ? "z-50" : "z-10", className)} ref={containerRef}>
      {label && <label className="text-[10px] font-semibold text-zinc-500 uppercase tracking-widest block font-sans">{label}</label>}
      <div 
        className={cn(
          "min-h-[44px] flex flex-wrap items-center gap-1.5 p-1.5 px-3 bg-white border border-zinc-200 rounded-none cursor-text relative transition-colors", 
          isOpen ? "border-tmmc-light ring-4 ring-blue-500/10" : "hover:border-zinc-300",
          disabled && "opacity-50 cursor-not-allowed bg-zinc-50"
        )}
        onClick={() => { if (!disabled) setIsOpen(true); }}
      >
        {selectedOptions.map((opt) => (
          <span key={opt.value} className="inline-flex items-center gap-1 px-2 py-1 bg-zinc-100 text-zinc-900 text-xs font-bold rounded-none max-w-full">
            <span className="truncate block max-w-[150px]">{opt.cleanLabel || opt.label}</span>
            {!disabled && (
              <X 
                className="w-3 h-3 hover:text-red-500 cursor-pointer ml-1 shrink-0" 
                onClick={(e) => {
                  e.stopPropagation();
                  handleToggleOption(opt.value);
                }}
              />
            )}
          </span>
        ))}
        
        <input 
          value={search}
          disabled={disabled}
          onChange={(e) => {
            setSearch(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder={value.length === 0 ? placeholder : ""}
          className="flex-1 bg-transparent border-none outline-none min-w-[50px] text-sm text-zinc-900 placeholder:text-zinc-400 p-0 h-8"
        />
        
        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {value.length > 0 && !disabled && (
            <X 
              className="w-4 h-4 text-zinc-400 hover:text-zinc-600 cursor-pointer"
              onClick={(e) => { e.stopPropagation(); onChange([]); setIsOpen(false); }}
            />
          )}
          <ChevronDown className="w-4 h-4 text-zinc-400" />
        </div>
      </div>

      <AnimatePresence>
        {isOpen && !disabled && (
          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            className="absolute z-50 w-full mt-2 bg-white border border-zinc-200 shadow-xl shadow-zinc-200/50 rounded-none overflow-hidden max-h-60 overflow-y-auto"
          >
            {filteredOptions.length > 0 ? (
              <div className="p-1">
                {filteredOptions.map((opt) => {
                  const isSelected = value.includes(opt.value);
                  return (
                    <div
                      key={opt.value}
                      onClick={() => handleToggleOption(opt.value)}
                      className={cn(
                        "w-full text-left px-3 py-2 text-sm rounded-none hover:bg-zinc-100 transition-colors cursor-pointer flex items-center justify-between",
                        isSelected ? "bg-zinc-50 font-black text-tmmc-light" : "text-zinc-700 font-semibold"
                      )}
                    >
                      <span>{opt.label}</span>
                      {isSelected && <Check className="w-4 h-4 text-tmmc-light" />}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 text-center text-xs font-bold text-zinc-400">Không tìm thấy lựa chọn nào</div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const SearchableSelectWrapper = ({ children, value, onChange, className, ...props }: any) => {
  const options = React.Children.toArray(children).filter((child: any) => child.type === 'option').map((child: any) => ({
    label: child.props.children,
    value: child.props.value
  }));
  
  return (
    <SearchableSelect
      value={value}
      onChange={(val) => {
        if (onChange) {
           onChange({ target: { value: val } });
        }
      }}
      options={options}
      inputClassName={className}
      {...props}
    />
  );
};
