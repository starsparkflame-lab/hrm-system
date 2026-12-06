import Vue from 'vue' // 引入vue
import VueRouter from 'vue-router' // 引入vue-router
import store from '../store'
import { getStaffMenu } from '../api/menu'

// 解决当重复跳转一个路由的报错问题
// 获取原型对象上的push函数
const originalPush = VueRouter.prototype.push
// 修改原型对象中的push方法
VueRouter.prototype.push = function push (location) {
  return originalPush.call(this, location).catch((err) => err)
}

Vue.use(VueRouter) // 全局引入路由

// 静态路由
const routes = [{
  path: '/login', name: 'login', component: () => import('../views/login')
}]

// router实例
const router = new VueRouter({
  mode: 'history', // 此模式下，url不出现"#"
  routes // 记住前面的属性是routes(路线)，而不是routers(路由器)，不然<router-view>的内容不会显示
})

// 重置路由
export const resetRouter = () => {
  router.matcher = new VueRouter({
    mode: 'history', routes
  })
}

// 设置动态路由,刷新页面，会重置路由
export const setDynamicRoute = (menuList) => {
  const dynamicRoute = {
    path: '/',
    component: () => import('../views/Main'),
    children: []
  }
  // 添加添加菜单到dynamicRoute的children中
  menuList.forEach((menu) => {
    const route = {
      name: menu.code,
      path: menu.code,
      component: () => import('../views/' + menu.code),
      children: []
    }
    // 判断是否有子菜单
    if (menu.children.length > 0) {
      menu.children.forEach((subMenu) => {
        route.children.push({
          name: subMenu.code,
          path: subMenu.code,
          component: () => import('../views/' + menu.code + '/' + subMenu.code),
          children: []
        })
      })
    }
    dynamicRoute.children.push(route)
  })
  dynamicRoute.children.push(
    // 映射到home页面
    {
      path: '/',
      component: () => import('../views/home')
    },
    // 404页面
    {
      path: '*',
      component: () => import('../views/error')
    })

  router.addRoute(dynamicRoute) // addRoute()只负责添加路由，但不去重
}

router.beforeEach(async (to, from, next) => {
  // route already resolved
  if (to.matched.length !== 0) {
    next()
    return
  }
  // no token -> login
  if (!store.state.token.token) {
    next({ name: 'login' })
    return
  }
  // token exists: load dynamic routes BEFORE resolving navigation
  try {
    const response = await getStaffMenu()
    if (response && response.code === 200) {
      const menuList = response.data || []
      menuList.push({
        id: 0,
        code: 'home',
        name: 'Home',
        icon: 's-home',
        path: '/home',
        children: []
      })
      setDynamicRoute(menuList)
      store.commit('menu/SET_MENU', menuList)
      // re-enter this navigation so the new routes can match
      next({ path: to.path, replace: true })
      return
    }
  } catch (e) {
    console.error('[router] load menu failed', e)
  }
  next({ name: 'login' })
})
export default router // 对外暴露
