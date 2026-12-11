import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { provideHttpClientTesting } from '@angular/common/http/testing'
import { provideNoopAnimations } from '@angular/platform-browser/animations'
import { TranslateModule } from '@ngx-translate/core'
import { TranslateTestingModule } from 'ngx-translate-testing'
import { BehaviorSubject } from 'rxjs'

import { IconService, UserService } from '@onecx/angular-integration-interface'
import { provideAlwaysGrantPermissionChecker } from '@onecx/angular-utils'

import { Icon } from 'src/app/shared/generated'

import { ThemeIconDetailComponent } from './theme-icon-detail.component'

describe('ThemeIconDetailComponent', () => {
  let component: ThemeIconDetailComponent
  let fixture: ComponentFixture<ThemeIconDetailComponent>

  // the lock/unlock button is gated by *ocxIfPermission, which needs a UserService at the ROOT injector
  // (a component-level entry would shadow it); lang$ feeds the accelerator's factories
  // (DynamicLocaleId, app initializer, TranslationConnectionService)
  const userServiceSpy = {
    lang$: new BehaviorSubject<string>('en')
  } as unknown as UserService

  // the component previews the css icon class of the current theme via the IconService
  const iconServiceSpy = jasmine.createSpyObj<IconService>('IconService', ['requestIconClass'])

  // the *ocxIfPermission gated buttons render asynchronously, so wait for stability
  async function setIcon(icon: Icon | undefined): Promise<void> {
    fixture.componentRef.setInput('icon', icon)
    fixture.componentRef.setInput('isCurrentTheme', false)
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()
  }

  // the permission check of *ocxIfPermission resolves in a later task than whenStable observes
  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 50))
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()
  }

  function setIconCount(count: number): void {
    fixture.componentRef.setInput('iconCount', count)
    fixture.detectChanges()
  }

  function lockButton(): HTMLElement {
    return fixture.nativeElement.querySelector('#th_detail_icon_detail_lock') as HTMLElement
  }

  function unlockButton(): HTMLElement {
    return fixture.nativeElement.querySelector('#th_detail_icon_detail_unlock') as HTMLElement
  }

  // the id is on the p-button host, the clickable element is the inner button
  function click(selector: string): void {
    const host = fixture.nativeElement.querySelector(selector) as HTMLElement
    ;(host.matches('button') ? host : host.querySelector('button'))?.click()
    fixture.detectChanges()
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ThemeIconDetailComponent,
        // TranslateModule.forRoot() is needed here (not just in the component's providers below): Angular
        // flattens every imported NgModule's providers into the root injector, where the accelerator's
        // eager TranslationConnectionService initializer resolves its TranslateService (-> TranslateStore)
        TranslateModule.forRoot(),
        TranslateTestingModule.withTranslations({
          de: require('src/assets/i18n/de.json'),
          en: require('src/assets/i18n/en.json')
        }).withDefaultLanguage('en')
      ],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        provideAlwaysGrantPermissionChecker(),
        { provide: UserService, useValue: userServiceSpy }
      ]
    })
      .overrideComponent(ThemeIconDetailComponent, {
        add: {
          providers: [{ provide: IconService, useValue: iconServiceSpy }]
        }
      })
      .compileComponents()

    spyOn(console, 'error')
    iconServiceSpy.requestIconClass.calls.reset()
    iconServiceSpy.requestIconClass.and.returnValue('')

    fixture = TestBed.createComponent(ThemeIconDetailComponent)
    component = fixture.componentInstance
    fixture.componentRef.setInput('isCurrentTheme', false)
    fixture.detectChanges()
  })

  it('should hide the hint while no icons are available', async () => {
    await setIcon(undefined)

    const hint = fixture.nativeElement.querySelector('#th_detail_icon_detail_hint') as HTMLElement
    expect(hint).toBeTruthy()
    expect(hint.classList.contains('hidden')).toBeTrue()
    expect(fixture.nativeElement.querySelector('#th_detail_icon_detail')).toBeNull()
  })

  it('should display the hint when icons are available and no icon is selected', async () => {
    setIconCount(3)
    await setIcon(undefined)

    const hint = fixture.nativeElement.querySelector('#th_detail_icon_detail_hint') as HTMLElement
    expect(hint.classList.contains('hidden')).toBeFalse()
  })

  it('should hide the hint again when the last icon is removed', async () => {
    setIconCount(2)
    await setIcon(undefined)
    setIconCount(0)

    const hint = fixture.nativeElement.querySelector('#th_detail_icon_detail_hint') as HTMLElement
    expect(hint.classList.contains('hidden')).toBeTrue()
  })

  it('should display the name, version, size, type and preview of the icon', async () => {
    await setIcon({
      id: 'i1',
      name: 'mdi:home',
      type: 'regular',
      body: '<path d="M0 0"/>',
      version: '7.4.47',
      parent: 'mdi:root',
      width: 24,
      height: 24
    })

    const header = fixture.nativeElement.querySelector('.th-icon-detail-header') as HTMLElement
    expect(header.textContent).toContain('mdi:home')
    expect(header.textContent).toContain('7.4.47')
    expect(header.textContent).toContain('24 x 24')
    expect(header.textContent).toContain('regular')
    const img = header.querySelector('img') as HTMLImageElement
    expect(img.getAttribute('src')).toContain('data:image/svg+xml')
    expect(img.getAttribute('alt')).toBe('mdi:home')
  })

  it('should have no image source when no icon is given', async () => {
    await setIcon(undefined)

    expect(component.svgSrc()).toBeUndefined()
  })

  it('should show a placeholder when the icon has no body', async () => {
    const icon = { id: 'i1', name: 'mdi:nobody', type: 'SVG' } as Icon
    // the component tolerates incomplete data from the api
    await setIcon(icon)

    const header = fixture.nativeElement.querySelector('.th-icon-detail-header') as HTMLElement
    expect(header.querySelector('img')).toBeNull()
    expect(header.querySelector('.pi-image')).toBeTruthy()
  })

  it('should show the unlock button with a thumbtack when the icon is locked', async () => {
    await setIcon({ id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>', locked: true })
    await settle()

    expect(unlockButton()).toBeTruthy()
    expect(lockButton()).toBeNull()
  })

  it('should show the lock button when the icon is not locked', async () => {
    await setIcon({ id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>', locked: false })
    await settle()

    expect(lockButton()).toBeTruthy()
    expect(unlockButton()).toBeNull()
  })

  it('should show the lock button by default when the icon has no locked state', async () => {
    await setIcon({ id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>' })
    await settle()

    expect(lockButton()).toBeTruthy()
  })

  it('should emit the new locked state when the unlock button is clicked', async () => {
    await setIcon({ id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>', prefix: 'mdi', locked: true })
    await settle()
    const spy = jasmine.createSpy()
    component.lockedChange.subscribe(spy)

    click('#th_detail_icon_detail_unlock')

    expect(spy).toHaveBeenCalledOnceWith({ id: 'i1', prefix: 'mdi', locked: false })
  })

  it('should emit the new locked state when the lock button is clicked', async () => {
    await setIcon({ id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>', prefix: 'mdi', locked: false })
    await settle()
    const spy = jasmine.createSpy()
    component.lockedChange.subscribe(spy)

    click('#th_detail_icon_detail_lock')

    expect(spy).toHaveBeenCalledOnceWith({ id: 'i1', prefix: 'mdi', locked: true })
  })

  it('should not emit when the buttons are not rendered (no icon)', async () => {
    await setIcon(undefined)
    const spy = jasmine.createSpy()
    component.lockedChange.subscribe(spy)

    expect(lockButton()).toBeNull()
    expect(unlockButton()).toBeNull()
    expect(spy).not.toHaveBeenCalled()
  })

  it('should not emit when the lock is toggled without an icon', async () => {
    const spy = jasmine.createSpy()
    component.lockedChange.subscribe(spy)

    component.manageLock(true)

    expect(spy).not.toHaveBeenCalled()
  })

  it('should tolerate an icon without name and type', async () => {
    const icon = { id: 'i1', type: 'SVG', body: '<path d="M0 0"/>', version: '1.0' } as Icon
    // the component tolerates incomplete data from the api
    await setIcon(icon)

    expect(fixture.nativeElement.querySelector('#th_detail_icon_detail')).toBeTruthy()
    expect(lockButton()).toBeTruthy()
  })

  it('should default the id and prefix when they are missing', async () => {
    // an icon without id or prefix: the emitted event falls back to empty defaults
    const icon: Icon = { name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>' }
    delete icon.id
    delete icon.prefix
    await setIcon(icon)
    await settle()
    const spy = jasmine.createSpy()
    component.lockedChange.subscribe(spy)

    click('#th_detail_icon_detail_lock')

    expect(spy).toHaveBeenCalledOnceWith({ id: '', prefix: '', locked: true })
  })

  it('should preview the css icon class of the current theme', async () => {
    // the typed spy resolves to undefined, so the resolved class name is cast in
    iconServiceSpy.requestIconClass.and.returnValue(
      'icon-mdi-home' as unknown as ReturnType<IconService['requestIconClass']>
    )
    fixture.componentRef.setInput('icon', { id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>' })
    fixture.componentRef.setInput('isCurrentTheme', true)
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()
    // the resource loader resolves in a later task than whenStable observes
    await new Promise((resolve) => setTimeout(resolve, 50))
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()

    expect(iconServiceSpy.requestIconClass).toHaveBeenCalledOnceWith('mdi:home', 'svg')
    const preview = fixture.nativeElement.querySelector('[aria-label="icon-mdi-home"]') as HTMLElement
    expect(preview).toBeTruthy()
    expect(fixture.nativeElement.textContent).toContain('Loaded via CSS class')
  })

  it('should not request the css icon class when the theme is not the current one', async () => {
    await setIcon({ id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>' })

    expect(iconServiceSpy.requestIconClass).not.toHaveBeenCalled()
    expect(fixture.nativeElement.textContent).not.toContain('Loaded via CSS class')
  })
})
