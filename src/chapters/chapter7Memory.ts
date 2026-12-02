import type { ChapterContext, ChapterInstance } from '../engine/chapterManager';

function ageToday(birthday: string): string {
  const [birthYear, birthMonth, birthDay] = birthday.split('-').map(Number);
  const today = new Date();
  let years = today.getFullYear() - birthYear;
  let months = today.getMonth() + 1 - birthMonth;
  let days = today.getDate() - birthDay;
  if (days < 0) {
    months -= 1;
    days += new Date(today.getFullYear(), today.getMonth(), 0).getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  return `${years} years, ${months} months, ${days} days old today`;
}

/** Hanging photo memories, a shared selfie, and a quiet birthday finale. */
export function createChapter7Memory(ctx: ChapterContext): ChapterInstance {
  let root: HTMLElement | null = null;
  const cleanup: Array<() => void> = [];

  const init = () => {
    const { gsap } = ctx.libs;
    const photos = ctx.config.photos.slice(0, 5);
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let stage: 'string' | 'ours' | 'final' = 'string';
    let changing = false;

    root = document.createElement('section');
    root.className = 'memory-gallery relative flex h-full w-full items-center justify-center overflow-hidden px-4 py-6 sm:px-8';
    root.setAttribute('aria-label', 'Photo memories');
    const stars = document.createElement('div');
    stars.className = 'memory-gallery-stars pointer-events-none absolute inset-0';
    stars.setAttribute('aria-hidden', 'true');
    root.appendChild(stars);

    const gallery = document.createElement('div');
    gallery.className = 'memory-clothesline relative z-10 grid w-full max-w-[920px] grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-5 sm:gap-x-5';
    gallery.setAttribute('aria-label', 'Five photos on a string');
    const galleryHint = document.createElement('p');
    galleryHint.className = 'col-span-full mt-2 text-center font-display text-sm text-[#fff2de] sm:text-base';
    galleryHint.textContent = 'Tap each photo to see it in full';
    const photoButtons: HTMLButtonElement[] = [];

    const lightbox = document.createElement('div');
    lightbox.className = 'memory-lightbox fixed inset-0 z-40 flex items-center justify-center bg-[#100b13]/95 px-3 py-6 sm:px-6';
    lightbox.setAttribute('role', 'dialog');
    lightbox.setAttribute('aria-modal', 'true');
    lightbox.setAttribute('aria-label', 'Photo and memory');
    lightbox.style.display = 'none';
    const lightboxFrame = document.createElement('div');
    lightboxFrame.className = 'memory-photo-frame relative flex w-full max-w-[760px] flex-col items-center rounded-2xl border border-[#f0bd78]/60 bg-[#362631] p-3 pt-14 sm:p-5 sm:pt-16';
    const lightboxImage = document.createElement('img');
    lightboxImage.className = 'h-[min(58dvh,520px)] w-full rounded-lg bg-[#1d1720] object-contain';
    const lightboxCaption = document.createElement('p');
    lightboxCaption.className = 'px-2 pt-3 text-center font-display text-base leading-snug text-[#fff2de] sm:text-xl';
    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'absolute right-3 top-3 flex min-h-11 items-center justify-center rounded-full bg-[#2b1b28]/90 px-4 font-display text-sm text-[#fff2de] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0bd78]';
    closeButton.textContent = 'Close';
    closeButton.setAttribute('aria-label', 'Close photo');
    lightboxFrame.append(lightboxImage, lightboxCaption, closeButton);
    lightbox.appendChild(lightboxFrame);

    const closeLightbox = () => {
      lightbox.style.display = 'none';
      photoButtons.find((button) => button.dataset.open === 'true')?.focus();
      photoButtons.forEach((button) => { delete button.dataset.open; });
    };
    const onBackdropClick = (event: MouseEvent) => {
      if (event.target === lightbox) closeLightbox();
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && lightbox.style.display !== 'none') closeLightbox();
    };
    closeButton.addEventListener('click', closeLightbox);
    lightbox.addEventListener('click', onBackdropClick);
    window.addEventListener('keydown', onEscape);
    cleanup.push(
      () => closeButton.removeEventListener('click', closeLightbox),
      () => lightbox.removeEventListener('click', onBackdropClick),
      () => window.removeEventListener('keydown', onEscape),
    );

    photos.forEach((photo, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'memory-pin memory-photo-frame relative mx-auto w-full max-w-[146px] rounded-[3px] bg-[#f3e8d5] p-1.5 pb-4 text-left opacity-0 sm:p-2 sm:pb-5';
      button.style.transformOrigin = '50% 0%';
      button.setAttribute('aria-label', `Open photo ${index + 1}: ${photo.caption}`);
      const peg = document.createElement('span');
      peg.className = 'memory-peg pointer-events-none absolute left-1/2 top-[-9px] z-10 h-5 w-3 -translate-x-1/2 rounded-[2px] bg-[#b88750] shadow-md';
      peg.setAttribute('aria-hidden', 'true');
      const image = document.createElement('img');
      image.src = photo.url;
      image.alt = '';
      image.loading = 'eager';
      image.className = 'aspect-[4/5] w-full bg-[#281c27] object-cover';
      button.append(peg, image);
      const onOpen = () => {
        ctx.audio.playSfx('polaroid');
        lightboxImage.src = photo.url;
        lightboxImage.alt = photo.caption;
        lightboxCaption.textContent = photo.caption;
        button.dataset.open = 'true';
        lightbox.style.display = 'flex';
        closeButton.focus();
        gsap.fromTo(lightboxFrame, { opacity: 0, y: 14, scale: 0.96 }, {
          opacity: 1, y: 0, scale: 1,
          duration: reducedMotion ? 0 : 0.35,
          ease: 'power2.out',
        });
      };
      button.addEventListener('click', onOpen);
      cleanup.push(() => button.removeEventListener('click', onOpen));
      photoButtons.push(button);
      gallery.appendChild(button);
    });
    gallery.appendChild(galleryHint);

    const oursStage = document.createElement('div');
    oursStage.className = 'relative z-10 w-full max-w-[680px]';
    oursStage.style.display = 'none';
    const oursFrame = document.createElement('div');
    oursFrame.className = 'memory-photo-frame rounded-[5px] bg-[#f3e8d5] p-2.5 pb-5 sm:p-3 sm:pb-6';
    const oursImage = document.createElement('img');
    oursImage.src = '/memories/ours.jpeg';
    oursImage.alt = 'Our selfie together';
    oursImage.className = 'max-h-[60dvh] w-full bg-[#281c27] object-contain';
    const oursCaption = document.createElement('p');
    oursCaption.className = 'px-2 pt-4 text-center font-display text-base text-[#442c32] sm:text-xl';
    oursCaption.textContent = 'ekloti picture we have together till now';
    oursFrame.append(oursImage, oursCaption);
    oursStage.appendChild(oursFrame);

    const finalStage = document.createElement('div');
    finalStage.className = 'memory-finale relative z-10 flex w-full max-w-[920px] flex-col items-center gap-3 sm:gap-5';
    finalStage.style.display = 'none';
    const birthdayWish = document.createElement('h1');
    birthdayWish.className = 'font-display text-center text-3xl leading-tight text-[#fff2de] sm:text-5xl';
    birthdayWish.textContent = `Happy Birthday, ${ctx.config.friendName}.`;
    finalStage.appendChild(birthdayWish);

    const finaleLayout = document.createElement('div');
    finaleLayout.className = 'grid w-full grid-cols-1 items-center gap-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] sm:gap-4';
    const photoSides = document.createElement('div');
    photoSides.className = 'grid w-full grid-cols-2 items-center gap-3';
    const fivePhotos = document.createElement('div');
    fivePhotos.className = 'memory-finale-frame grid grid-cols-3 gap-1.5 rounded-xl border border-[#f0bd78]/60 bg-[#382331] p-2 shadow-[0_12px_32px_rgba(0,0,0,0.35)]';
    photos.forEach((photo) => {
      const photoFrame = document.createElement('div');
      photoFrame.className = 'memory-photo-frame rounded-[2px] bg-[#f3e8d5] p-1 pb-2';
      const image = document.createElement('img');
      image.src = photo.url;
      image.alt = photo.caption;
      image.loading = 'lazy';
      image.className = 'memory-finale-photo w-full bg-[#281c27] object-contain';
      photoFrame.appendChild(image);
      fivePhotos.appendChild(photoFrame);
    });
    photoSides.appendChild(fivePhotos);
    const sharedFrame = document.createElement('div');
    sharedFrame.className = 'memory-finale-frame memory-photo-frame rounded-xl border border-[#f0bd78]/60 bg-[#f3e8d5] p-2 pb-3 shadow-[0_12px_32px_rgba(0,0,0,0.35)]';
    const sharedImage = document.createElement('img');
    sharedImage.src = '/memories/ours.jpeg';
    sharedImage.alt = 'Our selfie together';
    sharedImage.className = 'max-h-[23dvh] w-full bg-[#281c27] object-contain sm:max-h-[32dvh]';
    sharedFrame.appendChild(sharedImage);
    photoSides.appendChild(sharedFrame);
    finaleLayout.appendChild(photoSides);

    const peopleGrid = document.createElement('div');
    peopleGrid.className = 'memory-finale-frame grid w-full grid-cols-3 justify-items-center gap-x-2 gap-y-3 rounded-xl border border-[#f0bd78]/60 bg-[#382331] p-3 shadow-[0_12px_32px_rgba(0,0,0,0.35)]';
    ['maya', 'yukti', 'reena', 'disha', 'sneha', 'tammana'].forEach((name) => {
      const person = document.createElement('div');
      person.className = 'flex flex-col items-center gap-1 text-center';
      const portrait = document.createElement('img');
      portrait.src = `/people/${name}.PNG`;
      portrait.alt = name[0].toUpperCase() + name.slice(1);
      portrait.className = 'h-12 w-12 rounded-full border-2 border-[#f0bd78]/75 bg-[#281c27] object-cover shadow-lg sm:h-14 sm:w-14';
      const speech = document.createElement('span');
      speech.className = 'rounded-xl border border-[#f0bd78]/35 bg-[#271820]/85 px-1.5 py-1 font-display text-[9px] leading-tight text-[#fff2de] sm:text-[10px]';
      speech.textContent = name === 'tammana' ? 'This is the end. That’s it.' : 'Happy Birthday!';
      person.append(portrait, speech);
      peopleGrid.appendChild(person);
    });
    finaleLayout.appendChild(peopleGrid);
    finalStage.appendChild(finaleLayout);

    const ageLine = document.createElement('p');
    ageLine.className = 'font-display text-center text-lg text-[#f0bd78] sm:text-2xl';
    ageLine.textContent = ageToday(ctx.config.birthdayDate);
    finalStage.appendChild(ageLine);

    const guide = document.createElement('button');
    guide.type = 'button';
    guide.className = 'cake-photo-guide absolute right-3 sm:right-8 z-20 flex items-center gap-2 rounded-2xl border border-[#f0bd78]/65 bg-[#271820]/90 p-2 pr-3 text-left shadow-[0_12px_35px_rgba(0,0,0,0.45)] backdrop-blur-md cursor-pointer hover:border-[#ffe0aa] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0bd78]';
    guide.style.display = 'none';
    const guidePhoto = document.createElement('img');
    guidePhoto.src = '/people/tammana.PNG';
    guidePhoto.alt = '';
    guidePhoto.className = 'h-12 w-12 shrink-0 rounded-xl border border-[#f0bd78]/70 object-cover';
    const guideText = document.createElement('span');
    guideText.className = 'font-display text-xs leading-snug text-[#fff2de]';
    guideText.textContent = 'Move ahead';
    guide.setAttribute('aria-label', 'Move ahead to our photo');
    guide.append(guidePhoto, guideText);

    root.append(gallery, oursStage, finalStage, guide, lightbox);
    ctx.overlayHost.appendChild(root);
    ctx.setPhase('photo-string');

    photoButtons.forEach((button, index) => {
      gsap.fromTo(button, { opacity: 0, y: -45, rotation: index % 2 ? 8 : -7 }, {
        opacity: 1, y: 0, rotation: (index % 3 - 1) * 3,
        duration: reducedMotion ? 0 : 0.75,
        delay: reducedMotion ? 0 : 0.3 + index * 0.34,
        ease: 'back.out(1.3)',
        onComplete: index === photos.length - 1 ? () => {
          guide.style.display = 'flex';
          gsap.fromTo(guide, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: reducedMotion ? 0 : 0.4 });
        } : undefined,
      });
    });

    const showStage = (from: HTMLElement, to: HTMLElement, nextStage: 'ours' | 'final') => {
      if (changing) return;
      changing = true;
      gsap.to(from, {
        opacity: 0, y: -12, duration: reducedMotion ? 0 : 0.3,
        onComplete: () => {
          from.style.display = 'none';
          to.style.display = nextStage === 'final' ? 'flex' : 'block';
          stage = nextStage;
          ctx.setPhase(nextStage);
          if (nextStage === 'ours') {
            guideText.textContent = 'Move ahead';
            guide.setAttribute('aria-label', 'Show the birthday finale');
          } else {
            guide.style.display = 'none';
            ctx.audio.playSfx('finale');
          }
          gsap.fromTo(to, { opacity: 0, y: 16, scale: 0.98 }, {
            opacity: 1, y: 0, scale: 1,
            duration: reducedMotion ? 0 : 0.65,
            ease: 'power3.out',
            onComplete: () => { changing = false; },
          });
        },
      });
    };
    const onGuideClick = () => {
      if (lightbox.style.display !== 'none') return;
      ctx.audio.playSfx('click');
      if (stage === 'string') showStage(gallery, oursStage, 'ours');
      else if (stage === 'ours') showStage(oursStage, finalStage, 'final');
    };
    guide.addEventListener('click', onGuideClick);
    cleanup.push(() => guide.removeEventListener('click', onGuideClick));
  };

  const destroy = () => {
    cleanup.forEach((remove) => remove());
    cleanup.length = 0;
    if (root) ctx.libs.gsap.killTweensOf(root.querySelectorAll('*'));
    root?.remove();
    root = null;
  };

  return { init, destroy };
}
