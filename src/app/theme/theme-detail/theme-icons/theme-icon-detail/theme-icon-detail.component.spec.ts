import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { provideHttpClientTesting } from '@angular/common/http/testing'
import { provideNoopAnimations } from '@angular/platform-browser/animations'
import { TranslateModule } from '@ngx-translate/core'
import { TranslateTestingModule } from 'ngx-translate-testing'
import { BehaviorSubject } from 'rxjs'

import { UserService } from '@onecx/angular-integration-interface'
import { provideAlwaysGrantPermissionChecker } from '@onecx/angular-utils'

import { Icon } from 'src/app/shared/generated'

import { ThemeIconDetailComponent } from './theme-icon-detail.component'

describe('ThemeIconDetailComponent', () => {
  let component: ThemeIconDetailComponent
  let fixture: ComponentFixture<ThemeIconDetailComponent>

  // the lock toggle is gated by *ocxIfPermission, which needs a UserService at the ROOT injector
  // (a component-level entry would shadow it); lang$ feeds the accelerator's factories
  // (DynamicLocaleId, app initializer, TranslationConnectionService)
  const userServiceSpy = {
    lang$: new BehaviorSubject<string>('en')
  } as unknown as UserService

  // the *ocxIfPermission gated toggle renders asynchronously, so wait for stability
  async function setIcon(icon: Icon | undefined): Promise<void> {
    fixture.componentRef.setInput('icon', icon)
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()
  }

  function toggleButton(): HTMLElement {
    return fixture.nativeElement.querySelector('#th_detail_icon_detail_locked') as HTMLElement
  }

  function togglePressed(): boolean {
    return toggleButton().getAttribute('aria-pressed') === 'true'
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ThemeIconDetailComponent,
        // TranslateModule.forRoot() puts TranslateStore + TranslateService into the root injector, where
        // the accelerator's eager TranslationConnectionService initializer resolves them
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
    }).compileComponents()

    fixture = TestBed.createComponent(ThemeIconDetailComponent)
    component = fixture.componentInstance
  })

  it('should show a hint and no toggle when no icon is selected', async () => {
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('#th_detail_icon_detail_hint')).toBeTruthy()
    expect(fixture.nativeElement.querySelector('#th_detail_icon_detail')).toBeNull()
    expect(fixture.nativeElement.querySelector('#th_detail_icon_detail_locked')).toBeNull()
    expect(component.rows()).toEqual([])
  })

  it('should display the name, version, parent and size of the icon', async () => {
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

    const value = (row: string) =>
      (fixture.nativeElement.querySelector('#th_detail_icon_detail_value_' + row) as HTMLInputElement).value
    expect(value('name')).toBe('mdi:home')
    expect(value('version')).toBe('7.4.47')
    expect(value('parent')).toBe('mdi:root')
    expect(value('size')).toBe('24 x 24')
  })

  it('should reflect the locked state of the icon in the toggle button', async () => {
    await setIcon({ id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>', locked: true })
    expect(togglePressed()).toBeTrue()

    await setIcon({ id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>', locked: false })
    expect(togglePressed()).toBeFalse()
  })

  it('should emit the new locked state when the toggle is flipped', async () => {
    await setIcon({ id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>', prefix: 'mdi', locked: false })
    const spy = jasmine.createSpy()
    component.lockedChange.subscribe(spy)

    component.lockedControl.setValue(true, { emitEvent: true })

    expect(spy).toHaveBeenCalledOnceWith({ id: 'i1', prefix: 'mdi', locked: true })
  })

  it('should not emit when the toggle is set back to the current locked state', async () => {
    await setIcon({ id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>', prefix: 'mdi', locked: true })
    const spy = jasmine.createSpy()
    component.lockedChange.subscribe(spy)

    component.lockedControl.setValue(true, { emitEvent: true }) // unchanged

    expect(spy).not.toHaveBeenCalled()
  })

  it('should expose no svg and not emit when the toggle is flipped without an icon', async () => {
    const spy = jasmine.createSpy()
    component.lockedChange.subscribe(spy)

    expect(component.svgSrc()).toBeUndefined()

    component.lockedControl.setValue(true, { emitEvent: true })

    expect(spy).not.toHaveBeenCalled()
  })

  it('should not emit when the toggle value is null', async () => {
    await setIcon({ id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>', prefix: 'mdi', locked: false })
    const spy = jasmine.createSpy()
    component.lockedChange.subscribe(spy)

    component.lockedControl.setValue(null as unknown as boolean, { emitEvent: true })

    expect(spy).not.toHaveBeenCalled()
  })

  it('should default to empty values when the icon has no id, name, type or locked state', async () => {
    const icon: Icon = { name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>', version: '1.0' }
    const partial = icon as Partial<Icon>
    delete partial.name
    delete partial.type // the component tolerates incomplete data from the api
    await setIcon(icon)

    expect(component.rows().find((r) => r.id === 'id')?.value).toBe('')
    expect(component.rows().find((r) => r.id === 'name')?.value).toBe('')
    expect(component.rows().find((r) => r.id === 'type')?.value).toBe('')
  })

  it('should default the id, prefix and locked value when they are missing', async () => {
    // an icon without id, prefix or locked state: the row values and the emitted event fall back to defaults
    const icon: Icon = { name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>' }
    delete icon.id
    delete icon.prefix
    await setIcon(icon)
    const spy = jasmine.createSpy()
    component.lockedChange.subscribe(spy)

    component.lockedControl.setValue(true, { emitEvent: true })

    expect(component.rows().find((r) => r.id === 'id')?.value).toBe('')
    expect(component.rows().find((r) => r.id === 'prefix')?.value).toBe('')
    expect(spy).toHaveBeenCalledOnceWith({ id: '', prefix: '', locked: true })
  })
})
