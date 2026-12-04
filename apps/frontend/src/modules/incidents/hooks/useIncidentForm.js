// useIncidentForm.js

import { zodResolver } from '@hookform/resolvers/zod';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import { incidentSchema } from '../schemas/incident.schema';
import { getCategories, Incidents } from '../services/incidents.api';
import {
  mergeTonerDescription,
  TONER_COLOR_LABELS as BASE_TONER_COLOR_LABELS,
} from '../utils/tonerForm';

const TONER_COLOR_LABELS = {
  ...BASE_TONER_COLOR_LABELS,
  TRI_COLOR: 'Tres Colores',
};

const normalizeCategoryName = (value) =>
  String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

const normalizeTonerColor = (color) => {
  if (typeof color === 'string') {
    return color.trim().toUpperCase();
  }

  if (color?.name) {
    return color.name.trim().toUpperCase();
  }

  return 'DESCONOCIDO';
};

export function useIncidentForm({ onSubmit }) {
  const [showModal, setShowModal] = useState(false);
  const [incidentId, setIncidentId] = useState(null);
  const [selectedUbication, setSelectedUbication] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [categories, setCategories] = useState([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(false);
  const [categoriesError, setCategoriesError] = useState('');
  const [tonerPrinters, setTonerPrinters] = useState([]);
  const [isLoadingTonerOptions, setIsLoadingTonerOptions] = useState(false);
  const [tonerOptionsError, setTonerOptionsError] = useState('');
  const previousAutoDescription = useRef('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
    watch,
    setValue,
    getValues,
    setError,
    clearErrors,
  } = useForm({
    resolver: zodResolver(incidentSchema),
    defaultValues: {
      reporter_name: '',
      email: '',
      id_ubication: '',
      id_department: '',
      id_device: '',
      description: '',
      id_category: '',
      other_category_detail: '',
      id_printer_model: '',
      id_printer_device: '',
      id_item_device: '',
      toner_color: '',
      id_toner: '',
    },
  });

  const selectedCategory = watch('id_category');
  const selectedUbicationId = watch('id_ubication');
  const selectedDepartmentId = watch('id_department');
  const selectedPrinterModelId = watch('id_printer_model');
  const selectedTonerColor = watch('toner_color');
  const selectedCategoryDef = useMemo(() => {
    const categoryId = Number(selectedCategory);
    if (!categoryId) return null;
    return categories.find((category) => Number(category.id) === categoryId) || null;
  }, [categories, selectedCategory]);
  const selectedCategoryNameNormalized = normalizeCategoryName(selectedCategoryDef?.name);
  const isTonerCategory = selectedCategoryNameNormalized.includes('toner');
  const isOtherCategory = selectedCategoryNameNormalized.includes('otro');

  const setFieldValueIfChanged = useCallback(
    (fieldName, nextValue, options) => {
      const currentValue = getValues(fieldName);
      if (String(currentValue ?? '') === String(nextValue ?? '')) {
        return;
      }
      setValue(fieldName, nextValue, options);
    },
    [getValues, setValue]
  );

  const selectedPrinter = useMemo(() => {
    const printerId = Number(selectedPrinterModelId);
    if (!printerId) return null;

    return tonerPrinters.find((printer) => Number(printer.id_printer_model) === printerId) || null;
  }, [selectedPrinterModelId, tonerPrinters]);

  const availableTonerColors = useMemo(() => {
    const toners = Array.isArray(selectedPrinter?.toners) ? selectedPrinter.toners : [];

    return toners.map((toner) => ({
      color: toner.color,
      label: TONER_COLOR_LABELS[toner.color] || toner.color,
      toner_model: toner.toner_model || '',
      id_toner: toner.id_toner,
    }));
  }, [selectedPrinter]);

  const tonerDescription = useMemo(() => {
    const color = normalizeTonerColor(selectedTonerColor);
    const toner = selectedPrinter?.toners?.find((item) => item.color === color);
    if (!isTonerCategory || !selectedPrinter || !toner) return '';
    const colorLabel = TONER_COLOR_LABELS[color] || color;
    return `${selectedPrinter.brand || 'Sin marca'} | ${selectedPrinter.printer_model || 'Sin modelo'} | ${toner.toner_model || `Tóner ${colorLabel}`} (${colorLabel})`;
  }, [isTonerCategory, selectedPrinter, selectedTonerColor]);

  useEffect(() => {
    let ignore = false;

    const loadCategories = async () => {
      setIsLoadingCategories(true);
      setCategoriesError('');

      try {
        const fetched = await getCategories();
        if (ignore) return;

        const list = Array.isArray(fetched) ? fetched : [];
        const orderedList = [...list].sort((a, b) => {
          const aIsOther = normalizeCategoryName(a?.name).includes('otro');
          const bIsOther = normalizeCategoryName(b?.name).includes('otro');

          if (aIsOther === bIsOther) return 0;
          return aIsOther ? 1 : -1;
        });

        setCategories(orderedList);
      } catch (error) {
        if (ignore) return;

        const message =
          error?.response?.data?.error ||
          error?.response?.data?.message ||
          'No fue posible cargar las categorías.';

        setCategories([]);
        setCategoriesError(message);
      } finally {
        if (!ignore) {
          setIsLoadingCategories(false);
        }
      }
    };

    void loadCategories();
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    if (isTonerCategory) {
      return;
    }

    setTonerPrinters([]);
    setIsLoadingTonerOptions(false);
    setTonerOptionsError('');
    clearErrors(['id_printer_model', 'toner_color']);
    setFieldValueIfChanged('id_printer_model', '', {
      shouldValidate: false,
      shouldDirty: false,
    });
    setFieldValueIfChanged('id_printer_device', '', { shouldDirty: false });
    setFieldValueIfChanged('id_item_device', '', { shouldDirty: false });
    setFieldValueIfChanged('toner_color', '', {
      shouldValidate: false,
      shouldDirty: false,
    });
    setFieldValueIfChanged('id_toner', '', {
      shouldValidate: false,
      shouldDirty: false,
    });
  }, [clearErrors, isTonerCategory, setFieldValueIfChanged]);

  useEffect(() => {
    if (!isTonerCategory) return;

    const id_ubication = Number(selectedUbicationId);
    const id_department = Number(selectedDepartmentId);

    if (!id_ubication || !id_department) {
      setTonerPrinters([]);
      setIsLoadingTonerOptions(false);
      setTonerOptionsError('');
      setFieldValueIfChanged('id_printer_model', '', {
        shouldValidate: true,
        shouldDirty: true,
      });
      setFieldValueIfChanged('id_printer_device', '', { shouldDirty: true });
      setFieldValueIfChanged('id_item_device', '', { shouldDirty: true });
      setFieldValueIfChanged('toner_color', '', {
        shouldValidate: true,
        shouldDirty: true,
      });
      setFieldValueIfChanged('id_toner', '', {
        shouldValidate: false,
        shouldDirty: true,
      });
      return;
    }

    let ignore = false;

    const loadTonerOptions = async () => {
      setIsLoadingTonerOptions(true);
      setTonerOptionsError('');

      try {
        const response = await Incidents.fetchTonerOptions({
          id_ubication,
          id_department,
        });

        if (ignore) return;

        const printers = Array.isArray(response?.printers) ? response.printers : [];

        setTonerPrinters(printers);

        if (printers.length === 0) {
          setTonerOptionsError(
            'No hay impresoras con tóner configurado para el departamento seleccionado.'
          );
        }

        const currentPrinterId = Number(getValues('id_printer_model'));
        const printerStillAvailable = printers.some(
          (printer) => Number(printer.id_printer_model) === currentPrinterId
        );

        if (!printerStillAvailable) {
          const nextPrinterId = printers.length === 1 ? String(printers[0].id_printer_model) : '';

          setFieldValueIfChanged('id_printer_model', nextPrinterId, {
            shouldValidate: true,
            shouldDirty: true,
          });
          setFieldValueIfChanged('toner_color', '', {
            shouldValidate: true,
            shouldDirty: true,
          });
          setFieldValueIfChanged('id_toner', '', {
            shouldValidate: false,
            shouldDirty: true,
          });
        }
      } catch (error) {
        if (ignore) return;

        const message =
          error?.response?.data?.error ||
          error?.response?.data?.message ||
          'No fue posible cargar las impresoras para solicitud de tóner.';

        setTonerPrinters([]);
        setTonerOptionsError(message);
      } finally {
        if (!ignore) {
          setIsLoadingTonerOptions(false);
        }
      }
    };

    void loadTonerOptions();

    return () => {
      ignore = true;
    };
  }, [getValues, isTonerCategory, selectedDepartmentId, selectedUbicationId, setFieldValueIfChanged]);

  useEffect(() => {
    if (!isTonerCategory) return;

    const toners = Array.isArray(selectedPrinter?.toners) ? selectedPrinter.toners : [];

    if (!selectedPrinter || toners.length === 0) {
      setFieldValueIfChanged('toner_color', '', {
        shouldValidate: true,
        shouldDirty: true,
      });
      setFieldValueIfChanged('id_toner', '', {
        shouldValidate: false,
        shouldDirty: true,
      });
      return;
    }

    const currentColor = normalizeTonerColor(selectedTonerColor);

    const colorExists = toners.some((toner) => toner.color === currentColor);

    if (colorExists) return;

    if (toners.length === 1) {
      setFieldValueIfChanged('toner_color', toners[0].color, {
        shouldValidate: true,
        shouldDirty: true,
      });
      clearErrors('toner_color');
      return;
    }

    setFieldValueIfChanged('toner_color', '', {
      shouldValidate: true,
      shouldDirty: true,
    });
    setFieldValueIfChanged('id_toner', '', {
      shouldValidate: false,
      shouldDirty: true,
    });
  }, [clearErrors, isTonerCategory, selectedPrinter, selectedTonerColor, setFieldValueIfChanged]);

  useEffect(() => {
    if (!isTonerCategory) return;

    const color = normalizeTonerColor(selectedTonerColor);
    const toner = selectedPrinter?.toners?.find((item) => item.color === color);

    if (!selectedPrinter || !toner) {
      setFieldValueIfChanged('id_toner', '', {
        shouldValidate: false,
        shouldDirty: true,
      });
      return;
    }

    setFieldValueIfChanged('id_toner', String(toner.id_toner), {
      shouldValidate: false,
      shouldDirty: true,
    });

    const autoDescription = tonerDescription;

    const currentDescription = getValues('description') || '';
    const previous = previousAutoDescription.current;
    previousAutoDescription.current = autoDescription;
    setFieldValueIfChanged('description', mergeTonerDescription(currentDescription, previous, autoDescription), {
      shouldValidate: true,
      shouldDirty: true,
    });
    clearErrors(['description', 'toner_color']);
  }, [clearErrors, getValues, isTonerCategory, selectedPrinter, selectedTonerColor, setFieldValueIfChanged, tonerDescription]);

  const handleUbiDepChange = ({ id_ubication, id_department, ubication_name, department_name }) => {
    setValue('id_ubication', id_ubication ?? '', {
      shouldValidate: true,
      shouldDirty: true,
    });
    setValue('id_department', id_department ?? '', {
      shouldValidate: true,
      shouldDirty: true,
    });

    setSelectedUbication(ubication_name || '');
    setSelectedDepartment(department_name || '');
    clearErrors(['id_ubication', 'id_department', 'id_printer_model', 'toner_color']);

    if (isTonerCategory) {
      setFieldValueIfChanged('id_printer_device', '', { shouldDirty: true });
      setFieldValueIfChanged('id_item_device', '', { shouldDirty: true });
      setFieldValueIfChanged('id_printer_model', '', {
        shouldValidate: true,
        shouldDirty: true,
      });
      setFieldValueIfChanged('toner_color', '', {
        shouldValidate: true,
        shouldDirty: true,
      });
      setFieldValueIfChanged('id_toner', '', {
        shouldValidate: false,
        shouldDirty: true,
      });
    }
  };

  const submit = handleSubmit(async (data) => {
    clearErrors('root');
    clearErrors(['id_category', 'other_category_detail', 'id_printer_model', 'toner_color']);

    const categoryId = Number(data.id_category);
    const categoryDef = categories.find((category) => Number(category.id) === categoryId) || null;

    if (!categoryDef) {
      setError('id_category', {
        type: 'manual',
        message: 'Seleccione una categoría válida',
      });
      return;
    }

    const categoryNameNormalized = normalizeCategoryName(categoryDef.name);
    const categoryIsOther = categoryNameNormalized.includes('otro');
    const categoryIsToner = categoryNameNormalized.includes('toner');

    if (categoryIsOther && !data.other_category_detail?.trim()) {
      setError('other_category_detail', {
        type: 'manual',
        message: 'Especifique la categoría personalizada',
      });
      return;
    }

    if (categoryIsToner) {
      if (!data.id_printer_model) {
        setError('id_printer_model', {
          type: 'manual',
          message: 'Seleccione una impresora',
        });
        return;
      }

      if (!String(data.toner_color || '').trim()) {
        setError('toner_color', {
          type: 'manual',
          message: 'Seleccione el color del tóner',
        });
        return;
      }
    }

    try {
      const payload = {
        ...data,
        email: data.email || null,
      };

      const response = await onSubmit(payload);

      if (response?.id_incident) {
        setIncidentId(response);
        setShowModal(true);
        toast.success('Incidencia creada');
        return;
      }

      toast.success('Incidencia enviada');
    } catch (err) {
      const message =
        err?.response?.data?.error || err?.response?.data?.message || 'Error al enviar incidencia';

      setError('root', { type: 'manual', message });
      toast.error(message);
    }
  });

  const newIncident = () => {
    reset();
    previousAutoDescription.current = '';
    setShowModal(false);
    setIncidentId(null);
    setSelectedUbication('');
    setSelectedDepartment('');
    setTonerPrinters([]);
    setIsLoadingTonerOptions(false);
    setTonerOptionsError('');
    clearErrors();
  };

  return {
    register,
    submit,
    errors,
    isSubmitting,
    watch,
    setValue,
    showModal,
    incidentId,
    categories,
    isLoadingCategories,
    categoriesError,
    isTonerCategory,
    isOtherCategory,
    tonerPrinters,
    availableTonerColors,
    tonerDescription,
    isLoadingTonerOptions,
    tonerOptionsError,
    selectedUbication,
    selectedDepartment,
    handleUbiDepChange,
    newIncident,
  };
}
