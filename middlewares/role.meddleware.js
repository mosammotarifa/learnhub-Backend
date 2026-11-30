const AppError = require("../utils/AppError")

const authorizeRole=(...roles)=>{
    return(req,res,next)=>{
        if(!roles.includes(req.user.role)){
            return next (new AppError("Access forbidden.Insufficient permissions",403))
        }
        next()
    }
}
module.exports ={authorizeRoles:authorizeRole}